import { AIInterpretation, SemanticMeaning } from '@/types/haptics';
import { defaultTranslatorProvider, TranslatorServiceError } from '@/services/ai/translator';
import { extractMessageContext } from './contextExtractor';
import {
  buildInitialConfigForEvent,
  EVENT_CATEGORY_META,
  getEventDefinition,
} from './eventRegistry';
import {
  ConfidenceTier,
  ExtractedMessageContext,
  MessageUnderstandingResult,
  RichEventId,
} from '@/features/translator/types';

interface ClassificationCandidate {
  eventId: RichEventId;
  score: number;
  meaningSummary: string;
  eventStatus: string;
  userIntent: string;
  candidateEvents?: RichEventId[];
}

function classifyByDomainAndContext(
  rawMessage: string,
  ctx: ExtractedMessageContext
): ClassificationCandidate {
  const lower = ctx.normalizedText.toLowerCase();

  // 0. Check explicit conflict or false-alarm clearance first
  if (
    /\b(all clear|false alarm|no danger|safe now|situation resolved|danger passed|threat cleared)\b/.test(
      lower
    ) ||
    (ctx.polarity === 'negative' && /\b(fire|emergency|danger|threat|alarm)\b/.test(lower))
  ) {
    return {
      eventId: 'all_clear',
      score: 0.9,
      meaningSummary: 'Previous safety concern or hazard has cleared.',
      eventStatus: 'Safe / Resolved',
      userIntent: 'Safety Resolved',
    };
  }

  // 1. Underspecified vague utterances ("It's done.", "Done.", "Ready.")
  if (ctx.isAmbiguous) {
    if (/\b(fail|error|broke|didn't work|did not work)\b/.test(lower)) {
      return {
        eventId: 'unknown',
        score: 0.4,
        meaningSummary: `"${rawMessage.trim()}" indicates an unspecified issue or failure.`,
        eventStatus: 'Needs Clarification',
        userIntent: 'Clarification Required',
        candidateEvents: ['task_failed', 'payment_failed', 'system_error'],
      };
    }
    return {
      eventId: 'unknown',
      score: 0.42,
      meaningSummary: `"${rawMessage.trim()}" does not specify what finished or happened.`,
      eventStatus: 'Needs Clarification',
      userIntent: 'Clarification Required',
      candidateEvents: [
        'task_completed',
        'payment_successful',
        'delivery_arrived',
        'scheduled_event_completed',
      ],
    };
  }

  // 2. Safety & Emergency (real active hazards & directional approaches)
  if (
    /\b(fire|smoke detector|fire alarm|evacuate)\b/.test(lower) &&
    ctx.polarity === 'affirmative'
  ) {
    return {
      eventId: 'fire_warning',
      score: 0.94,
      meaningSummary: 'Urgent fire hazard or evacuation alert detected.',
      eventStatus: 'Critical',
      userIntent: 'Evacuation Emergency',
    };
  }

  if (/\b(emergency|sos|critical danger|life[- ]?threatening|ambulance|911)\b/.test(lower)) {
    return {
      eventId: 'emergency_alert',
      score: 0.93,
      meaningSummary: 'Critical emergency situation requiring immediate attention.',
      eventStatus: 'Critical',
      userIntent: 'Critical Emergency',
    };
  }

  if (
    /\b(security alert|intruder|unauthorized|breach|lockdown|suspicious activity)\b/.test(lower)
  ) {
    return {
      eventId: 'security_alert',
      score: 0.9,
      meaningSummary: 'Security alert or unauthorized activity detected.',
      eventStatus: 'Attention Required',
      userIntent: 'Security Warning',
    };
  }

  if (
    (/\b(someone|somebody|anyone|person|pedestrian|people|runner|cyclist|rider|motorcyclist|car|truck|bus|van|scooter|bike|bicycle|vehicle|train|object|obstacle|something|stranger|crowd)\b/.test(
      lower
    ) &&
      /\b(approaching|coming|close|behind|watch out|heading toward|stepping)\b/.test(lower)) ||
    (/\bapproaching\s+(?:you|quickly|fast)?\s*from\b/.test(lower) &&
      !/\b(cab|taxi|ride|delivery|package|courier|order)\b/.test(lower))
  ) {
    const dir = ctx.spatial.direction;
    if (dir === 'behind') {
      return {
        eventId: 'approaching_behind',
        score: 0.92,
        meaningSummary: 'Someone or something is approaching from behind.',
        eventStatus: 'Active Warning',
        userIntent: 'Warning Alert',
      };
    }
    if (dir === 'left') {
      return {
        eventId: 'approaching_left',
        score: 0.92,
        meaningSummary: 'Movement or hazard approaching from your left.',
        eventStatus: 'Active Warning',
        userIntent: 'Directional Safety Warning',
      };
    }
    if (dir === 'right') {
      return {
        eventId: 'approaching_right',
        score: 0.92,
        meaningSummary: 'Movement or hazard approaching from your right.',
        eventStatus: 'Active Warning',
        userIntent: 'Directional Safety Warning',
      };
    }
    return {
      eventId: 'danger_ahead',
      score: 0.87,
      meaningSummary: 'Approaching object or person ahead requiring caution.',
      eventStatus: 'Active Hazard',
      userIntent: 'Safety Warning',
    };
  }

  if (/\b(immediate stop|stop immediately|halt|freeze|stop!)\b/.test(lower)) {
    return {
      eventId: 'immediate_stop',
      score: 0.92,
      meaningSummary: 'Instruction to stop moving immediately.',
      eventStatus: 'Critical Stop',
      userIntent: 'Stop Immediately',
    };
  }

  if (/\b(danger|hazard|watch out|caution|warning|obstacle)\b/.test(lower)) {
    const isObstacle = /\b(obstacle|blocked|pothole|stairs|curb)\b/.test(lower);
    return {
      eventId: isObstacle ? 'obstacle_ahead' : 'danger_ahead',
      score: 0.87,
      meaningSummary: isObstacle
        ? 'Physical obstacle detected along the path.'
        : 'Caution or safety hazard alert.',
      eventStatus: 'Active Hazard',
      userIntent: 'Safety Warning',
    };
  }

  // 3. Finance & Transactions
  if (
    /\b(payments?|paid|transactions?|transfers?|money|refunds?|cards?|balance|invoices?|salary|credited|debited|deposit)\b/.test(
      lower
    )
  ) {
    if (/\b(low balance|insufficient funds|balance is low)\b/.test(lower)) {
      return {
        eventId: 'low_balance_alert',
        score: 0.91,
        meaningSummary: 'Account balance is low and requires attention.',
        eventStatus: 'Low Balance',
        userIntent: 'Financial Caution',
      };
    }
    if (
      ctx.polarity === 'negative' ||
      /\b(failed|declined|rejected|unsuccessful|error|bounced)\b/.test(lower)
    ) {
      return {
        eventId: 'payment_failed',
        score: 0.92,
        meaningSummary: 'Payment or financial transaction did not succeed.',
        eventStatus: 'Failed',
        userIntent: 'Transaction Error Alert',
      };
    }
    if (/\b(pending|processing|verifying|awaiting|in progress)\b/.test(lower)) {
      return {
        eventId: 'transaction_pending',
        score: 0.89,
        meaningSummary: 'Financial transaction is pending completion.',
        eventStatus: 'Pending',
        userIntent: 'Status Update',
      };
    }
    if (/\b(received|credited|deposited|incoming|got paid)\b/.test(lower)) {
      return {
        eventId: 'money_received',
        score: 0.92,
        meaningSummary: 'Money or payment has been received.',
        eventStatus: 'Received',
        userIntent: 'Credit Confirmation',
      };
    }
    if (/\b(sent|transferred|debited|wired)\b/.test(lower)) {
      return {
        eventId: 'money_sent',
        score: 0.9,
        meaningSummary: 'Money transfer has been sent.',
        eventStatus: 'Sent',
        userIntent: 'Transfer Confirmation',
      };
    }
    if (
      /\b(success|successful|succeeded|completed|confirmed|processed|approved|done)\b/.test(lower)
    ) {
      return {
        eventId: 'payment_successful',
        score: 0.91,
        meaningSummary: 'Payment completed successfully.',
        eventStatus: 'Successful',
        userIntent: 'Transaction Confirmation',
      };
    }
  }

  // 4. Transportation & Cab / Navigation
  if (/\b(cab|taxi|uber|lyft|ola|auto|driver|ride|pickup vehicle)\b/.test(lower)) {
    if (/\b(cancel|cancelled|canceled)\b/.test(lower)) {
      return {
        eventId: 'cab_delayed',
        score: 0.86,
        meaningSummary: 'Ride or cab status interrupted / cancelled.',
        eventStatus: 'Cancelled / Delayed',
        userIntent: 'Delay Notice',
      };
    }
    if (
      /\b(delay|delayed|late|traffic|running behind)\b/.test(lower) ||
      (ctx.polarity === 'negative' && /\b(arriv|here|wait|reach)\w*\b/.test(lower))
    ) {
      return {
        eventId: 'cab_delayed',
        score: 0.9,
        meaningSummary: 'Your cab is delayed or has not arrived yet.',
        eventStatus: 'Delayed',
        userIntent: 'Delay Notice',
      };
    }
    if (
      (ctx.certainty === 'uncertain' && ctx.sentenceType !== 'question') ||
      ctx.tense === 'future' ||
      /\b(might|may|could|minute|mins|away|approaching|on the way|coming|eta)\b/.test(lower)
    ) {
      return {
        eventId: 'cab_approaching',
        score: ctx.certainty === 'uncertain' ? 0.74 : 0.89,
        meaningSummary:
          ctx.timeReference.raw
            ? `Your cab is expected to arrive (${ctx.timeReference.label.toLowerCase()}).`
            : 'Your cab is approaching.',
        eventStatus: ctx.certainty === 'uncertain' ? 'Expected / Uncertain' : 'Approaching',
        userIntent: 'Arrival Estimate',
      };
    }
    return {
      eventId: 'cab_arrived',
      score: 0.92,
      meaningSummary: ctx.spatial.direction
        ? `Your cab has arrived and is waiting on your ${ctx.spatial.direction}.`
        : 'Your cab has arrived and is waiting.',
      eventStatus: 'Arrived',
      userIntent: 'Pickup Arrival Alert',
    };
  }

  // 5. Delivery & Orders
  if (/\b(deliver(?:y|ies)|packages?|parcels?|couriers?|orders?|shipments?|food|groceries)\b/.test(lower)) {
    if (/\b(cancel|cancelled|canceled)\b/.test(lower)) {
      return {
        eventId: 'order_cancelled',
        score: 0.9,
        meaningSummary: 'Order or delivery has been cancelled.',
        eventStatus: 'Cancelled',
        userIntent: 'Cancellation Notice',
      };
    }
    if (
      /\b(delay|delayed|late|postponed)\b/.test(lower) ||
      (ctx.polarity === 'negative' && /\b(arriv|deliver)\w*\b/.test(lower))
    ) {
      return {
        eventId: 'delivery_delayed',
        score: 0.9,
        meaningSummary: 'Delivery has been delayed or not yet arrived.',
        eventStatus: 'Delayed',
        userIntent: 'Delay Notice',
      };
    }
    if (/\b(ready for pickup|ready to collect|pickup counter|locker)\b/.test(lower)) {
      return {
        eventId: 'package_ready_for_pickup',
        score: 0.91,
        meaningSummary: 'Your package is ready for pickup.',
        eventStatus: 'Ready for Pickup',
        userIntent: 'Actionable Notice',
      };
    }
    if (/\b(order confirmed|confirmed|placed)\b/.test(lower) && !/\b(arrived|here|door)\b/.test(lower)) {
      return {
        eventId: 'order_confirmed',
        score: 0.9,
        meaningSummary: 'Your order has been confirmed.',
        eventStatus: 'Confirmed',
        userIntent: 'Confirmation Notice',
      };
    }
    if (
      ctx.tense === 'future' ||
      (ctx.certainty === 'uncertain' && ctx.sentenceType !== 'question') ||
      /\b(might|may|could|out for delivery|on the way|approaching|soon|in \d+)\b/.test(lower)
    ) {
      return {
        eventId: 'delivery_approaching',
        score: ctx.certainty === 'uncertain' ? 0.74 : 0.89,
        meaningSummary: 'Delivery is approaching soon.',
        eventStatus: 'Approaching',
        userIntent: 'Arrival Update',
      };
    }
    return {
      eventId: 'delivery_arrived',
      score: 0.92,
      meaningSummary: ctx.spatial.locationLabel
        ? `Your delivery has arrived at the ${ctx.spatial.locationLabel}.`
        : 'Your delivery has arrived.',
      eventStatus: 'Arrived',
      userIntent: 'Arrival Notification',
    };
  }

  // 6. Navigation & Directions
  if (
    /\b(destination|route|navigation|wrong direction|wrong way|u[- ]?turn|turn around|turn left|turn right|keep left|keep right|go straight|continue straight|recalculat|rerout)\b/.test(
      lower
    )
  ) {
    if (/\b(wrong direction|wrong way|u[- ]?turn|turn around|missed turn)\b/.test(lower)) {
      return {
        eventId: 'wrong_direction',
        score: 0.91,
        meaningSummary: 'You may be heading the wrong way; correction needed.',
        eventStatus: 'Off Route',
        userIntent: 'Correction Alert',
      };
    }
    if (/\b(route changed|rerout|recalculat|new route|detour)\b/.test(lower)) {
      return {
        eventId: 'route_changed',
        score: 0.9,
        meaningSummary: 'Navigation route has changed.',
        eventStatus: 'Changed',
        userIntent: 'Route Update',
      };
    }
    if (/\b(reached your destination|journey completed|you have arrived at your destination|arrived at destination)\b/.test(lower)) {
      return {
        eventId: 'journey_completed',
        score: 0.91,
        meaningSummary: 'You have arrived at your destination.',
        eventStatus: 'Completed',
        userIntent: 'Arrival Confirmation',
      };
    }
    if (/\bdestination\b/.test(lower) && /\b(near|nearby|close|ahead)\b/.test(lower)) {
      return {
        eventId: 'destination_nearby',
        score: 0.9,
        meaningSummary: 'Your destination is nearby.',
        eventStatus: 'Active',
        userIntent: 'Navigation Arrival Cue',
      };
    }
    if (ctx.spatial.direction === 'left' || (!ctx.spatial.direction && /\bturn left|keep left\b/.test(lower))) {
      return {
        eventId: 'turn_left',
        score: 0.92,
        meaningSummary: 'Navigation turn instruction to the left.',
        eventStatus: 'Active',
        userIntent: 'Directional Instruction',
      };
    }
    if (ctx.spatial.direction === 'right' || (!ctx.spatial.direction && /\bturn right|keep right\b/.test(lower))) {
      return {
        eventId: 'turn_right',
        score: 0.92,
        meaningSummary: 'Navigation turn instruction to the right.',
        eventStatus: 'Active',
        userIntent: 'Directional Instruction',
      };
    }
    if (/\bstraight|forward\b/.test(lower)) {
      return {
        eventId: 'continue_straight',
        score: 0.9,
        meaningSummary: 'Continue moving straight ahead.',
        eventStatus: 'Active',
        userIntent: 'Directional Instruction',
      };
    }
    if (/\bstop\b/.test(lower)) {
      return {
        eventId: 'nav_stop',
        score: 0.9,
        meaningSummary: 'Stop movement instruction.',
        eventStatus: 'Stopped',
        userIntent: 'Urgent Stop Instruction',
      };
    }
    return {
      eventId: 'destination_nearby',
      score: 0.8,
      meaningSummary: 'Navigation update.',
      eventStatus: 'Active',
      userIntent: 'Navigation Cue',
    };
  }

  // 7. Health & Fitness
  if (
    /\b(workouts?|exercise|fitness|gym|run|running|jog|water|hydrate|hydration|medications?|medicine|pills?|tablets?|doses?|rest|sleep|steps?)\b/.test(
      lower
    )
  ) {
    if (/\b(medication|medicine|pill|tablet|dose)\b/.test(lower)) {
      return {
        eventId: 'medication_reminder',
        score: 0.93,
        meaningSummary: 'Reminder to take your medication.',
        eventStatus: 'Reminder Due',
        userIntent: 'Important Health Reminder',
      };
    }
    if (/\b(water|hydrate|hydration|drink)\b/.test(lower)) {
      return {
        eventId: 'water_reminder',
        score: 0.92,
        meaningSummary: 'Hydration reminder to drink water.',
        eventStatus: 'Reminder Due',
        userIntent: 'Gentle Health Reminder',
      };
    }
    if (/\b(fitness goal|step goal|steps achieved|workout goal)\b/.test(lower)) {
      return {
        eventId: 'fitness_goal_achieved',
        score: 0.91,
        meaningSummary: 'Fitness goal achieved.',
        eventStatus: 'Achieved',
        userIntent: 'Milestone Achievement',
      };
    }
    if (/\bworkout\b/.test(lower)) {
      if (/\b(complet|finish|done)\w*\b/.test(lower) && ctx.polarity === 'affirmative' && ctx.tense !== 'future') {
        return {
          eventId: 'workout_completed',
          score: 0.91,
          meaningSummary: 'Your workout session has been completed.',
          eventStatus: 'Completed',
          userIntent: 'Success Celebration',
        };
      }
      if (/\b(start|begun|begin)\w*\b/.test(lower)) {
        return {
          eventId: 'workout_started',
          score: 0.9,
          meaningSummary: 'Your workout session has started.',
          eventStatus: 'Started',
          userIntent: 'Activity Tracking',
        };
      }
      return {
        eventId: 'exercise_reminder',
        score: 0.87,
        meaningSummary: 'Exercise session reminder.',
        eventStatus: 'Reminder Due',
        userIntent: 'Activity Reminder',
      };
    }
    if (/\brest|relax|stretch\b/.test(lower)) {
      return {
        eventId: 'rest_reminder',
        score: 0.88,
        meaningSummary: 'Reminder to rest and recharge.',
        eventStatus: 'Reminder Due',
        userIntent: 'Gentle Rest Prompt',
      };
    }
    return {
      eventId: 'exercise_reminder',
      score: 0.87,
      meaningSummary: 'Exercise activity reminder.',
      eventStatus: 'Reminder Due',
      userIntent: 'Activity Reminder',
    };
  }

  // 8. Device & Technology
  if (
    /\b(battery|power|bluetooth|headphones|earbuds|charger|charging|charged|wifi|wi-fi|network|internet|download|system error|crash|disconnected|connected)\b/.test(
      lower
    )
  ) {
    if (/\b(battery|power)\b/.test(lower) && /\b(low|critical|\d+%)\b/.test(lower)) {
      return {
        eventId: 'battery_low',
        score: 0.92,
        meaningSummary: 'Device battery is running low.',
        eventStatus: 'Low Battery',
        userIntent: 'Device Power Warning',
      };
    }
    if (/\b(charging completed|fully charged|battery full|100%)\b/.test(lower)) {
      return {
        eventId: 'charging_completed',
        score: 0.92,
        meaningSummary: 'Device battery charging is complete.',
        eventStatus: 'Fully Charged',
        userIntent: 'Completion Notice',
      };
    }
    if (/\b(download|file)\b/.test(lower) && /\b(complete|completed|finished|ready|done)\b/.test(lower) && ctx.polarity === 'affirmative') {
      return {
        eventId: 'download_completed',
        score: 0.91,
        meaningSummary: 'Download completed successfully.',
        eventStatus: 'Completed',
        userIntent: 'Completion Notice',
      };
    }
    if (/\b(wifi|wi-fi|network|internet)\b/.test(lower) && /\b(disconnected?|lost|offline|down|no connection)\b/.test(lower)) {
      return {
        eventId: 'network_disconnected',
        score: 0.91,
        meaningSummary: 'Network connectivity was lost.',
        eventStatus: 'Offline',
        userIntent: 'Connectivity Alert',
      };
    }
    if (/\b(system error|fatal|crash|server error|exception|error occurred)\b/.test(lower)) {
      return {
        eventId: 'system_error',
        score: 0.9,
        meaningSummary: 'A system or technical error occurred.',
        eventStatus: 'Error',
        userIntent: 'Error Notification',
      };
    }
    if (/\b(disconnected?|unpaired|lost connection)\b/.test(lower)) {
      return {
        eventId: 'device_disconnected',
        score: 0.9,
        meaningSummary: 'External device has disconnected.',
        eventStatus: 'Disconnected',
        userIntent: 'Disconnection Alert',
      };
    }
    if (/\b(connected?|paired)\b/.test(lower)) {
      return {
        eventId: 'device_connected',
        score: 0.9,
        meaningSummary: 'Device connected successfully.',
        eventStatus: 'Connected',
        userIntent: 'Connection Notice',
      };
    }
  }

  // 9. Productivity & Tasks (strict tense, polarity & status awareness!)
  if (
    /\b(tasks?|assignments?|jobs?|projects?|goals?|milestones?|reports?|tickets?|work|deadlines?|build|deploy)\b/.test(
      lower
    ) &&
    !/\b(meetings?|appointments?|standups?|break time|take a break|schedule)\b/.test(lower)
  ) {
    if (/\b(goal|milestone)\b/.test(lower) && /\b(achiev|reach|met|accomplish|complet)\w*\b/.test(lower) && ctx.polarity === 'affirmative' && ctx.tense !== 'future') {
      return {
        eventId: 'goal_achieved',
        score: 0.91,
        meaningSummary: 'Goal or milestone has been achieved.',
        eventStatus: 'Achieved',
        userIntent: 'Achievement Celebration',
      };
    }
    if (/\b(overdue|past due|missed the deadline|late)\b/.test(lower)) {
      return {
        eventId: 'task_overdue',
        score: 0.92,
        meaningSummary: 'Task is overdue and requires attention.',
        eventStatus: 'Overdue',
        userIntent: 'Urgent Reminder',
      };
    }
    if (/\b(fail|failed|crashed|broken)\b/.test(lower)) {
      return {
        eventId: 'task_failed',
        score: 0.91,
        meaningSummary: 'The task or job failed.',
        eventStatus: 'Failed',
        userIntent: 'Failure Alert',
      };
    }
    if (/\b(cancel|cancelled|canceled)\b/.test(lower)) {
      return {
        eventId: 'task_cancelled',
        score: 0.9,
        meaningSummary: 'The task has been cancelled.',
        eventStatus: 'Cancelled',
        userIntent: 'Cancellation Notice',
      };
    }
    // Check Negation: "Your task has not been completed."
    if (
      ctx.polarity === 'negative' &&
      /\b(complet|finish|done|ready|start)\w*\b/.test(lower)
    ) {
      return {
        eventId: 'task_pending',
        score: 0.91,
        meaningSummary: 'The task has not been completed yet and remains pending.',
        eventStatus: 'Incomplete',
        userIntent: 'Status Update',
      };
    }
    // Check Future Tense: "Your task will be completed tomorrow." or deadline
    if (
      ctx.tense === 'future' ||
      /\b(deadline|due|tomorrow|will be completed|expected to finish|going to finish)\b/.test(lower)
    ) {
      return {
        eventId: 'deadline_approaching',
        score: 0.89,
        meaningSummary: ctx.timeReference.raw
          ? `Task completion scheduled or expected (${ctx.timeReference.label.toLowerCase()}).`
          : 'Task deadline or upcoming completion approaching.',
        eventStatus: 'Upcoming',
        userIntent: 'Reminder Notification',
      };
    }
    if (/\b(pending|waiting|queued|unfinished|incomplete)\b/.test(lower)) {
      return {
        eventId: 'task_pending',
        score: 0.89,
        meaningSummary: 'Task is still pending completion.',
        eventStatus: 'Pending',
        userIntent: 'Status Update',
      };
    }
    if (/\b(started|begun|running|in progress|working on)\b/.test(lower)) {
      return {
        eventId: 'task_started',
        score: 0.9,
        meaningSummary: 'Task has started and is in progress.',
        eventStatus: 'Started',
        userIntent: 'Progress Notification',
      };
    }
    if (
      /\b(completed|finished|done|ready|passed|uploaded)\b/.test(lower) &&
      ctx.polarity === 'affirmative'
    ) {
      const hasIssues = /\b(issue|problem|partial|partially|warning|error)\b/.test(lower);
      return {
        eventId: 'task_completed',
        score: 0.92,
        meaningSummary: hasIssues
          ? 'The task completed with partial progress or issues.'
          : 'The task has been successfully completed.',
        eventStatus: hasIssues ? 'Partially Completed' : 'Completed',
        userIntent: hasIssues ? 'Status Update' : 'Success Notification',
      };
    }
    return {
      eventId: 'progress_update',
      score: 0.82,
      meaningSummary: 'Work or task progress update.',
      eventStatus: 'In Progress',
      userIntent: 'Status Update',
    };
  }

  // 10. Time & Scheduling
  if (
    /\b(appointments?|meetings?|standups?|call at|events?|sessions?|classes|break time|lunch break|coffee break|take a\s+(?:\w+\s+)?break|schedule)\b/.test(
      lower
    )
  ) {
    if (/\b(break time|lunch break|coffee break|take a\s+(?:\w+\s+)?break)\b/.test(lower)) {
      return {
        eventId: 'break_time',
        score: 0.9,
        meaningSummary: 'Reminder to take a short break.',
        eventStatus: 'Due Now',
        userIntent: 'Wellness Pause',
      };
    }
    if (/\b(invit|invited you)\b/.test(lower)) {
      return {
        eventId: 'meeting_invitation',
        score: 0.89,
        meaningSummary: 'You received a meeting or calendar invitation.',
        eventStatus: 'Invited',
        userIntent: 'Scheduling Invite',
      };
    }
    if (/\b(completed|ended|finished|over)\b/.test(lower) && ctx.tense === 'past' && ctx.polarity === 'affirmative') {
      return {
        eventId: 'scheduled_event_completed',
        score: 0.89,
        meaningSummary: 'Scheduled meeting or event has concluded.',
        eventStatus: 'Completed',
        userIntent: 'Completion Notice',
      };
    }
    if (/\b(starting now|has started|begun|starts now|time for your)\b/.test(lower)) {
      return {
        eventId: 'event_starting',
        score: 0.91,
        meaningSummary: 'Scheduled event or meeting is starting now.',
        eventStatus: 'Started',
        userIntent: 'Start Alert',
      };
    }
    if (/\b(starting soon|in \d+\s*(?:min|mins|minutes)|about to start)\b/.test(lower)) {
      return {
        eventId: 'meeting_starting_soon',
        score: 0.91,
        meaningSummary: ctx.timeReference.raw
          ? `Meeting starting soon (${ctx.timeReference.label.toLowerCase()}).`
          : 'Meeting is starting soon.',
        eventStatus: 'Starting Soon',
        userIntent: 'Pre-Meeting Alert',
      };
    }
    return {
      eventId: 'appointment_reminder',
      score: 0.89,
      meaningSummary: ctx.timeReference.raw
        ? `Upcoming appointment or schedule reminder (${ctx.timeReference.label.toLowerCase()}).`
        : 'Upcoming appointment or schedule reminder.',
      eventStatus: 'Upcoming',
      userIntent: 'Schedule Reminder',
    };
  }

  // 11. Communication & Social
  if (
    /\b(calls?|calling|ring(?:ing)?|missed calls?|voicemails?|messages?|texts?|dms?|emails?|chats?|repl(?:y|ies)|waiting at|waiting outside|waiting for you)\b/.test(
      lower
    )
  ) {
    if (/\b(missed calls?|missed voice|missed video|voicemails?)\b/.test(lower)) {
      return {
        eventId: 'missed_call',
        score: 0.92,
        meaningSummary: 'You have a missed phone or voice call.',
        eventStatus: 'Missed',
        userIntent: 'Follow-Up Notice',
      };
    }
    if (/\b(incoming call|is calling|calling you|phone is ringing)\b/.test(lower)) {
      return {
        eventId: 'incoming_call',
        score: 0.93,
        meaningSummary: 'Someone is calling you right now.',
        eventStatus: 'Ringing',
        userIntent: 'Real-Time Call Alert',
      };
    }
    if (/\b(waiting outside|waiting at|waiting for you|is here waiting)\b/.test(lower)) {
      return {
        eventId: 'someone_waiting',
        score: 0.9,
        meaningSummary: 'Someone is waiting for you.',
        eventStatus: 'Waiting Now',
        userIntent: 'In-Person Alert',
      };
    }
    if (/\b(urgent|asap|immediately)\b/.test(lower)) {
      return {
        eventId: 'urgent_message',
        score: 0.9,
        meaningSummary: 'Urgent message received needing prompt attention.',
        eventStatus: 'Urgent',
        userIntent: 'Urgent Communication',
      };
    }
    if (/\b(reply required|please reply|needs your reply|respond)\b/.test(lower)) {
      return {
        eventId: 'reply_required',
        score: 0.88,
        meaningSummary: 'A message requires your reply.',
        eventStatus: 'Awaiting Reply',
        userIntent: 'Action Prompt',
      };
    }
    if (/\b(important|priority)\b/.test(lower)) {
      return {
        eventId: 'important_message',
        score: 0.89,
        meaningSummary: 'Important message received.',
        eventStatus: 'Important',
        userIntent: 'Priority Communication',
      };
    }
    return {
      eventId: 'message_received',
      score: 0.86,
      meaningSummary: 'New message or communication received.',
      eventStatus: 'Received',
      userIntent: 'Standard Message Notice',
    };
  }

  // 12. Remaining Spatial Instruction Fallback
  if (ctx.spatial.direction && ctx.spatial.direction !== 'unknown' && ctx.spatial.direction !== 'none') {
    const dirEventMap: Record<string, RichEventId> = {
      left: 'turn_left',
      right: 'turn_right',
      straight: 'continue_straight',
      front: 'continue_straight',
      behind: 'wrong_direction',
    };
    const ev = dirEventMap[ctx.spatial.direction] ?? 'destination_nearby';
    return {
      eventId: ev,
      score: 0.78,
      meaningSummary: `Spatial cue toward ${ctx.spatial.direction}.`,
      eventStatus: 'Active',
      userIntent: 'Directional Cue',
    };
  }

  if (ctx.sentenceType === 'reminder') {
    return {
      eventId: 'appointment_reminder',
      score: 0.72,
      meaningSummary: 'General reminder notification.',
      eventStatus: 'Reminder',
      userIntent: 'Reminder Notification',
    };
  }

  // Clear informative statement fallback that doesn't match a specialized event
  if (ctx.normalizedText.split(/\s+/).length >= 5 && !ctx.hasConflict) {
    return {
      eventId: 'general_info',
      score: 0.64,
      meaningSummary: ctx.normalizedText,
      eventStatus: 'Informational',
      userIntent: 'Informational Update',
      candidateEvents: ['general_info', 'message_received', 'important_message'],
    };
  }

  return {
    eventId: 'unknown',
    score: 0.3,
    meaningSummary: 'Could not determine a specific event cleanly from this wording.',
    eventStatus: 'Needs Clarification',
    userIntent: 'Clarification Required',
    candidateEvents: [
      'general_info',
      'important_message',
      'task_completed',
      'appointment_reminder',
    ],
  };
}

function mapLegacyAiToFallbackEvent(ai: AIInterpretation): RichEventId {
  switch (ai.eventType) {
    case 'cab_arrival':
      return 'cab_arrived';
    case 'delivery_arrival':
      return 'delivery_arrived';
    case 'task_complete':
      return 'task_completed';
    case 'success':
      return 'goal_achieved';
    case 'warning':
      return ai.urgency === 'critical' ? 'emergency_alert' : 'danger_ahead';
    case 'navigation':
      if (ai.direction === 'left') return 'turn_left';
      if (ai.direction === 'right') return 'turn_right';
      if (ai.direction === 'forward') return 'continue_straight';
      return 'destination_nearby';
    case 'notification':
      return ai.urgency === 'high' ? 'important_message' : 'message_received';
    default:
      return 'unknown';
  }
}

function calibrateConfidenceScore(
  rawScore: number,
  ctx: ExtractedMessageContext,
  eventId: RichEventId
): {
  calibrated: number | null;
  tier: ConfidenceTier;
  requiresConfirmation: boolean;
  statusBadgeText: string;
  clarificationPrompt: string | null;
} {
  if (eventId === 'unknown') {
    return {
      calibrated: null,
      tier: 'unknown',
      requiresConfirmation: true,
      statusBadgeText: 'Needs Confirmation',
      clarificationPrompt:
        'Meaning is ambiguous or underspecified. Choose the intended event below so no misleading vibration is created.',
    };
  }

  let score = Math.min(0.95, Math.max(0.25, rawScore));
  let clarificationReasons: string[] = [];

  if (ctx.sentenceType === 'question') {
    score = Math.min(score, 0.48);
    clarificationReasons.push('phrased as a question rather than a confirmed event');
  }
  if (ctx.certainty === 'hypothetical') {
    score = Math.min(score, 0.46);
    clarificationReasons.push('describes a conditional or hypothetical scenario');
  } else if (ctx.certainty === 'uncertain') {
    score = Math.min(score, 0.72);
    clarificationReasons.push('includes uncertainty wording ("might" / "maybe")');
  }
  if (ctx.hasConflict && ctx.conflictReason) {
    score = Math.min(score, 0.5);
    clarificationReasons.push(ctx.conflictReason.toLowerCase());
  }
  if (ctx.secondaryEventHint) {
    score = Math.min(score, 0.76);
    clarificationReasons.push(
      `contains multiple events (${ctx.secondaryEventHint.replace('Also mentions: ', '')})`
    );
  }

  // Never output uncalibrated 100% — cap at 95% to encourage transparent verification
  const calibrated = Math.round(score * 100) / 100;

  if (calibrated >= 0.8) {
    return {
      calibrated,
      tier: 'high',
      requiresConfirmation: false,
      statusBadgeText: `Auto · ${Math.round(calibrated * 100)}%`,
      clarificationPrompt: null,
    };
  }

  if (calibrated >= 0.55) {
    return {
      calibrated,
      tier: 'medium',
      requiresConfirmation: true,
      statusBadgeText: `Verify · ${Math.round(calibrated * 100)}%`,
      clarificationPrompt:
        clarificationReasons.length > 0
          ? `Detected likely meaning, but message ${clarificationReasons.join(' and ')}. Verify the fields below before generating.`
          : 'Please review the detected event and options before generating a vibration.',
    };
  }

  return {
    calibrated: null,
    tier: 'low',
    requiresConfirmation: true,
    statusBadgeText: 'Needs Confirmation',
    clarificationPrompt:
      clarificationReasons.length > 0
        ? `This message ${clarificationReasons.join(' and ')}. Confirm below whether you still want to generate this alert.`
        : 'Low certainty detected. Confirm the event type below before generating.',
  };
}

/**
 * Orchestrates contextual understanding, event classification, confidence calibration,
 * and schema initialization. Works cleanly both offline and with optional AI hints while
 * never allowing uncalibrated LLM guesses or naive keyword matches to misclassify context.
 */
export async function understandUserMessage(
  rawMessage: string,
  options?: { authToken?: string | null; offlineOnly?: boolean }
): Promise<MessageUnderstandingResult> {
  const ctx = extractMessageContext(rawMessage);
  const localMatch = classifyByDomainAndContext(rawMessage, ctx);

  let analysisSource: MessageUnderstandingResult['analysisSource'] = 'on_device_context';
  let chosenMatch = localMatch;

  // Optional cloud AI assistance when online & configured; contextual deterministic checks retain final guardrails
  if (!options?.offlineOnly) {
    try {
      const remoteAi = await defaultTranslatorProvider.translateMessage(rawMessage, {
        authToken: options?.authToken,
      });
      analysisSource = 'hybrid_ai';

      // Use remote AI ONLY when local context was general/uncertain and message is NOT explicitly ambiguous/negated/question
      if (
        chosenMatch.eventId === 'general_info' &&
        !ctx.isAmbiguous &&
        ctx.polarity === 'affirmative' &&
        ctx.tense !== 'future' &&
        remoteAi.eventType !== 'unknown'
      ) {
        const mappedEvent = mapLegacyAiToFallbackEvent(remoteAi);
        if (mappedEvent !== 'unknown') {
          const defItem = getEventDefinition(mappedEvent);
          chosenMatch = {
            eventId: mappedEvent,
            score: Math.min(0.84, remoteAi.confidence),
            meaningSummary: `${defItem.label}: ${ctx.normalizedText}`,
            eventStatus: defItem.defaultStatus,
            userIntent: defItem.defaultIntent,
          };
        }
      }
    } catch (err) {
      if (err instanceof TranslatorServiceError && err.code === 'INVALID_INPUT') {
        throw err;
      }
      // Graceful fallback to on-device contextual understanding engine when offline/unconfigured/timeout
      analysisSource = 'on_device_context';
    }
  }

  const defItem = getEventDefinition(chosenMatch.eventId);
  const categoryMeta = EVENT_CATEGORY_META[defItem.category];
  const initialConfig = buildInitialConfigForEvent(chosenMatch.eventId, ctx);
  const confidenceResult = calibrateConfidenceScore(
    chosenMatch.score,
    ctx,
    chosenMatch.eventId
  );

  return {
    originalMessage: ctx.normalizedText,
    categoryId: defItem.category,
    categoryLabel: categoryMeta.label,
    eventId: chosenMatch.eventId,
    eventLabel: defItem.label,
    meaningSummary: chosenMatch.meaningSummary,
    userIntent: chosenMatch.userIntent,
    eventStatus: chosenMatch.eventStatus,
    certainty: ctx.certainty,
    calibratedConfidence: confidenceResult.calibrated,
    confidenceTier: confidenceResult.tier,
    statusBadgeText: confidenceResult.statusBadgeText,
    requiresConfirmation: confidenceResult.requiresConfirmation,
    clarificationPrompt: confidenceResult.clarificationPrompt,
    candidateEvents: chosenMatch.candidateEvents ?? [],
    context: ctx,
    configValues: initialConfig,
    detectedConfigValues: { ...initialConfig },
    userEditedFields: [],
    analysisSource,
    pipelineStage: confidenceResult.requiresConfirmation
      ? 'clarification_needed'
      : 'message_understood',
  };
}

/**
 * Helper used to convert any Legacy SemanticMeaning (e.g. from Saved History re-open)
 * cleanly into a rich MessageUnderstandingResult.
 */
export function buildUnderstandingFromLegacySemantic(
  semantic: SemanticMeaning,
  originalMessage?: string
): MessageUnderstandingResult {
  const eventId = mapLegacyAiToFallbackEvent({
    ...semantic,
    confidence: 0.85,
    requiresConfirmation: false,
  });
  const ctx = extractMessageContext(originalMessage ?? semantic.eventType);
  const defItem = getEventDefinition(eventId);
  const categoryMeta = EVENT_CATEGORY_META[defItem.category];
  const configValues = buildInitialConfigForEvent(eventId, ctx);

  return {
    originalMessage: originalMessage ?? defItem.label,
    categoryId: defItem.category,
    categoryLabel: categoryMeta.label,
    eventId,
    eventLabel: defItem.label,
    meaningSummary: `${defItem.label}`,
    userIntent: defItem.defaultIntent,
    eventStatus: defItem.defaultStatus,
    certainty: 'confirmed',
    calibratedConfidence: null,
    confidenceTier: eventId === 'unknown' ? 'unknown' : 'high',
    statusBadgeText: 'Manual',
    requiresConfirmation: eventId === 'unknown',
    clarificationPrompt: null,
    candidateEvents: [],
    context: ctx,
    configValues,
    detectedConfigValues: { ...configValues },
    userEditedFields: [],
    analysisSource: 'manual_override',
    pipelineStage: 'user_confirmed',
  };
}
