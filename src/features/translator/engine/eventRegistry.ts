import {
  ConfigFieldKey,
  EventCategoryId,
  EventCategoryMeta,
  EventConfigFieldSpec,
  EventConfigValues,
  EventDefinition,
  ExtractedMessageContext,
  RichEventId,
} from '@/features/translator/types';

export const EVENT_CATEGORY_META: Record<EventCategoryId, EventCategoryMeta> = {
  productivity: {
    id: 'productivity',
    label: 'Productivity & Tasks',
    hapticCategory: 'Actions',
    iconName: 'task-alt',
  },
  transportation: {
    id: 'transportation',
    label: 'Transportation & Navigation',
    hapticCategory: 'Navigation',
    iconName: 'navigation',
  },
  delivery: {
    id: 'delivery',
    label: 'Delivery & Shopping',
    hapticCategory: 'Notifications',
    iconName: 'local-shipping',
  },
  safety: {
    id: 'safety',
    label: 'Safety & Emergency',
    hapticCategory: 'Safety',
    iconName: 'shield',
  },
  communication: {
    id: 'communication',
    label: 'Communication & Social',
    hapticCategory: 'Notifications',
    iconName: 'chat-bubble-outline',
  },
  scheduling: {
    id: 'scheduling',
    label: 'Time & Scheduling',
    hapticCategory: 'Notifications',
    iconName: 'schedule',
  },
  health: {
    id: 'health',
    label: 'Health & Fitness',
    hapticCategory: 'Actions',
    iconName: 'favorite-outline',
  },
  finance: {
    id: 'finance',
    label: 'Finance & Transactions',
    hapticCategory: 'Notifications',
    iconName: 'payments',
  },
  device: {
    id: 'device',
    label: 'Device & Technology',
    hapticCategory: 'Alerts',
    iconName: 'devices',
  },
  general: {
    id: 'general',
    label: 'General Information',
    hapticCategory: 'Notifications',
    iconName: 'info-outline',
  },
  unknown: {
    id: 'unknown',
    label: 'Needs Clarification',
    hapticCategory: 'Notifications',
    iconName: 'help-outline',
  },
};

const FIELD_SPECS: Record<
  EventDefinition['configGroup'],
  readonly EventConfigFieldSpec[]
> = {
  task: [
    {
      key: 'taskStatus',
      label: 'Event Status',
      defaultUnknownValue: 'unknown',
      options: [
        { value: 'completed', label: 'Completed' },
        { value: 'partially_completed', label: 'Partially Completed' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'pending', label: 'Pending / Incomplete' },
        { value: 'upcoming', label: 'Upcoming / Scheduled' },
        { value: 'overdue', label: 'Overdue' },
        { value: 'failed', label: 'Failed' },
        { value: 'cancelled', label: 'Cancelled' },
        { value: 'unknown', label: 'Unspecified' },
      ],
    },
    {
      key: 'completionType',
      label: 'Completion Type',
      defaultUnknownValue: 'successfully_completed',
      optional: true,
      showWhen: (vals) =>
        vals.taskStatus === 'completed' || vals.taskStatus === 'partially_completed',
      options: [
        { value: 'successfully_completed', label: 'Successfully Completed' },
        { value: 'completed_with_issues', label: 'Completed With Issues' },
        { value: 'unknown', label: 'Not Specified' },
      ],
    },
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
      ],
    },
    {
      key: 'feedbackStyle',
      label: 'Feedback Style',
      defaultUnknownValue: 'positive',
      options: [
        { value: 'subtle', label: 'Subtle' },
        { value: 'positive', label: 'Positive' },
        { value: 'distinctive', label: 'Distinctive' },
        { value: 'warning', label: 'Caution / Issue' },
      ],
    },
  ],

  navigation: [
    {
      key: 'direction',
      label: 'Direction',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
        { value: 'straight', label: 'Straight' },
        { value: 'ahead', label: 'Ahead' },
        { value: 'behind', label: 'Behind' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'distance',
      label: 'Distance',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'very_near', label: 'Very Near' },
        { value: 'near', label: 'Nearby' },
        { value: 'medium', label: 'Medium Range' },
        { value: 'far', label: 'Far' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'movement',
      label: 'Movement',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'approaching', label: 'Approaching' },
        { value: 'moving_away', label: 'Moving Away' },
        { value: 'stationary', label: 'Stationary' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'navigationStatus',
      label: 'Navigation Status',
      defaultUnknownValue: 'active',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'completed', label: 'Completed' },
        { value: 'changed', label: 'Route Changed' },
        { value: 'stopped', label: 'Stop Required' },
      ],
    },
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
      ],
    },
  ],

  cab: [
    {
      key: 'deliveryStatus',
      label: 'Cab Status',
      defaultUnknownValue: 'unknown',
      options: [
        { value: 'approaching', label: 'Approaching' },
        { value: 'arrived', label: 'Arrived / Waiting' },
        { value: 'delayed', label: 'Delayed' },
        { value: 'cancelled', label: 'Cancelled' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'direction',
      label: 'Pickup Direction',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
        { value: 'ahead', label: 'Ahead' },
        { value: 'behind', label: 'Behind' },
        { value: 'unknown', label: 'Not Specified' },
      ],
    },
    {
      key: 'timeReference',
      label: 'Estimated Time',
      defaultUnknownValue: 'not_specified',
      optional: true,
      options: [
        { value: 'now', label: 'Waiting Now' },
        { value: '5_min', label: 'Approx. 5 min' },
        { value: '15_min', label: 'Within 15 min' },
        { value: 'extracted', label: 'From Message ETA' },
        { value: 'not_specified', label: 'Not Specified' },
      ],
    },
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'Important / Waiting' },
      ],
    },
  ],

  safety: [
    {
      key: 'threatDirection',
      label: 'Threat Direction',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'front', label: 'Front / Ahead' },
        { value: 'behind', label: 'Behind' },
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'threatLevel',
      label: 'Threat Level',
      defaultUnknownValue: 'medium',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
        { value: 'critical', label: 'Critical' },
      ],
    },
    {
      key: 'distance',
      label: 'Distance',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'near', label: 'Near / Close' },
        { value: 'medium', label: 'Medium' },
        { value: 'far', label: 'Far' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'alertType',
      label: 'Alert Type',
      defaultUnknownValue: 'warning',
      options: [
        { value: 'caution', label: 'Caution' },
        { value: 'warning', label: 'Warning' },
        { value: 'emergency', label: 'Emergency' },
        { value: 'all_clear', label: 'All Clear' },
      ],
    },
    {
      key: 'suggestedResponse',
      label: 'Suggested Response',
      defaultUnknownValue: 'unknown',
      optional: true,
      showWhen: (vals, ctx) =>
        vals.suggestedResponse !== 'unknown' ||
        Boolean(ctx?.suggestedResponse) ||
        vals.threatLevel === 'high' ||
        vals.threatLevel === 'critical',
      options: [
        { value: 'be_aware', label: 'Be Aware' },
        { value: 'stop', label: 'Stop' },
        { value: 'move_away', label: 'Move Away' },
        { value: 'seek_shelter', label: 'Seek Shelter' },
        { value: 'unknown', label: 'Not Specified' },
      ],
    },
  ],

  delivery: [
    {
      key: 'deliveryStatus',
      label: 'Delivery Status',
      defaultUnknownValue: 'unknown',
      options: [
        { value: 'confirmed', label: 'Confirmed' },
        { value: 'approaching', label: 'Approaching / Out for Delivery' },
        { value: 'arrived', label: 'Arrived' },
        { value: 'ready_for_pickup', label: 'Ready for Pickup' },
        { value: 'delayed', label: 'Delayed' },
        { value: 'cancelled', label: 'Cancelled' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'deliveryLocation',
      label: 'Delivery Location',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'door', label: 'Door / Front Entrance' },
        { value: 'reception', label: 'Reception / Lobby' },
        { value: 'nearby', label: 'Nearby' },
        { value: 'locker', label: 'Pickup Counter / Locker' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'timeReference',
      label: 'Time / ETA',
      defaultUnknownValue: 'not_specified',
      optional: true,
      options: [
        { value: 'now', label: 'Right Now' },
        { value: '5_min', label: 'Approx. 5 min' },
        { value: '15_min', label: 'Within 15 min' },
        { value: 'tomorrow', label: 'Tomorrow' },
        { value: 'extracted', label: 'From Message ETA' },
        { value: 'not_specified', label: 'Not Specified' },
      ],
    },
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
      ],
    },
  ],

  payment: [
    {
      key: 'transactionStatus',
      label: 'Transaction Status',
      defaultUnknownValue: 'unknown',
      options: [
        { value: 'successful', label: 'Successful' },
        { value: 'failed', label: 'Failed' },
        { value: 'pending', label: 'Pending' },
        { value: 'reversed', label: 'Reversed / Refunded' },
        { value: 'low_balance', label: 'Low Balance Alert' },
        { value: 'unknown', label: 'Unknown' },
      ],
    },
    {
      key: 'transactionType',
      label: 'Transaction Type',
      defaultUnknownValue: 'unknown',
      optional: true,
      options: [
        { value: 'received', label: 'Received' },
        { value: 'sent', label: 'Sent' },
        { value: 'purchase', label: 'Purchase' },
        { value: 'balance_alert', label: 'Balance Alert' },
        { value: 'unknown', label: 'Not Specified' },
      ],
    },
    {
      key: 'paymentImportance',
      label: 'Payment Importance',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
      ],
    },
    {
      key: 'feedbackStyle',
      label: 'Feedback Style',
      defaultUnknownValue: 'confirmation',
      options: [
        { value: 'confirmation', label: 'Confirmation' },
        { value: 'warning', label: 'Warning' },
        { value: 'error', label: 'Error' },
        { value: 'subtle', label: 'Subtle' },
      ],
    },
  ],

  call: [
    {
      key: 'callType',
      label: 'Call Type',
      defaultUnknownValue: 'incoming',
      options: [
        { value: 'incoming', label: 'Incoming' },
        { value: 'missed', label: 'Missed' },
        { value: 'rejected', label: 'Rejected' },
      ],
    },
    {
      key: 'callerImportance',
      label: 'Caller Importance',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
        { value: 'urgent', label: 'Urgent' },
      ],
    },
    {
      key: 'notificationStyle',
      label: 'Notification Style',
      defaultUnknownValue: 'distinctive',
      options: [
        { value: 'subtle', label: 'Subtle' },
        { value: 'distinctive', label: 'Distinctive' },
      ],
    },
  ],

  message: [
    {
      key: 'priority',
      label: 'Message Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
        { value: 'urgent', label: 'Urgent' },
      ],
    },
    {
      key: 'messageAction',
      label: 'Expected Response',
      defaultUnknownValue: 'none',
      optional: true,
      options: [
        { value: 'none', label: 'Informational Only' },
        { value: 'reply_required', label: 'Reply Required' },
        { value: 'acknowledge', label: 'Meet / Respond' },
      ],
    },
    {
      key: 'notificationStyle',
      label: 'Notification Style',
      defaultUnknownValue: 'subtle',
      options: [
        { value: 'subtle', label: 'Subtle' },
        { value: 'distinctive', label: 'Distinctive' },
      ],
    },
  ],

  scheduling: [
    {
      key: 'scheduleStatus',
      label: 'Event Status',
      defaultUnknownValue: 'upcoming',
      options: [
        { value: 'upcoming', label: 'Upcoming' },
        { value: 'starting_soon', label: 'Starting Soon' },
        { value: 'started', label: 'Started' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    },
    {
      key: 'timeRemaining',
      label: 'Time Remaining',
      defaultUnknownValue: 'not_specified',
      optional: true,
      options: [
        { value: 'now', label: 'Now' },
        { value: 'soon', label: 'Starting Soon' },
        { value: '5_min', label: 'In ~5 Minutes' },
        { value: '15_min', label: 'In ~15 Minutes' },
        { value: 'tomorrow', label: 'Tomorrow' },
        { value: 'extracted', label: 'From Message Time' },
        { value: 'not_specified', label: 'Not Specified' },
      ],
    },
    {
      key: 'reminderPriority',
      label: 'Reminder Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
        { value: 'urgent', label: 'Urgent' },
      ],
    },
  ],

  health: [
    {
      key: 'wellnessStatus',
      label: 'Activity Status',
      defaultUnknownValue: 'reminder',
      options: [
        { value: 'reminder', label: 'Reminder Due' },
        { value: 'started', label: 'Started' },
        { value: 'completed', label: 'Completed / Goal Met' },
        { value: 'missed', label: 'Missed' },
      ],
    },
    {
      key: 'timeRemaining',
      label: 'Timing',
      defaultUnknownValue: 'not_specified',
      optional: true,
      options: [
        { value: 'now', label: 'Right Now' },
        { value: 'soon', label: 'Upcoming' },
        { value: 'not_specified', label: 'Not Specified' },
      ],
    },
    {
      key: 'reminderPriority',
      label: 'Reminder Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'low', label: 'Gentle' },
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
      ],
    },
  ],

  device: [
    {
      key: 'deviceState',
      label: 'Device State',
      defaultUnknownValue: 'unknown',
      options: [
        { value: 'low_battery', label: 'Low Battery' },
        { value: 'connected', label: 'Connected' },
        { value: 'disconnected', label: 'Disconnected / Offline' },
        { value: 'charged', label: 'Charging Completed' },
        { value: 'download_complete', label: 'Download Complete' },
        { value: 'error', label: 'System Error' },
        { value: 'unknown', label: 'Other' },
      ],
    },
    {
      key: 'severity',
      label: 'Severity',
      defaultUnknownValue: 'info',
      options: [
        { value: 'info', label: 'Informational' },
        { value: 'warning', label: 'Attention Needed' },
        { value: 'error', label: 'Error / Critical' },
      ],
    },
    {
      key: 'notificationStyle',
      label: 'Feedback Style',
      defaultUnknownValue: 'subtle',
      options: [
        { value: 'subtle', label: 'Subtle' },
        { value: 'positive', label: 'Confirmation' },
        { value: 'distinctive', label: 'Alert' },
      ],
    },
  ],

  general: [
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
      ],
    },
    {
      key: 'notificationStyle',
      label: 'Notification Style',
      defaultUnknownValue: 'subtle',
      options: [
        { value: 'subtle', label: 'Subtle' },
        { value: 'distinctive', label: 'Distinctive' },
      ],
    },
  ],

  unknown: [
    {
      key: 'priority',
      label: 'Priority',
      defaultUnknownValue: 'normal',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
      ],
    },
  ],
};

function def(
  partial: Omit<EventDefinition, 'category'> & { category: EventCategoryId }
): [RichEventId, EventDefinition] {
  return [partial.id, partial];
}

export const EVENT_REGISTRY = Object.fromEntries([
  // 1. Productivity & Tasks
  def({
    id: 'task_started',
    label: 'Task Started',
    category: 'productivity',
    iconName: 'play-circle-outline',
    defaultIntent: 'Progress Notification',
    defaultStatus: 'Started',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'task',
    baseConfig: { taskStatus: 'in_progress', priority: 'normal', feedbackStyle: 'subtle' },
    motifType: 'task_started',
  }),
  def({
    id: 'task_completed',
    label: 'Task Completed',
    category: 'productivity',
    iconName: 'task-alt',
    defaultIntent: 'Success Notification',
    defaultStatus: 'Completed',
    legacyEventType: 'task_complete',
    baseUrgency: 'normal',
    configGroup: 'task',
    baseConfig: {
      taskStatus: 'completed',
      completionType: 'successfully_completed',
      priority: 'normal',
      feedbackStyle: 'positive',
    },
    motifType: 'task_complete',
  }),
  def({
    id: 'task_pending',
    label: 'Task Pending / Incomplete',
    category: 'productivity',
    iconName: 'pending-actions',
    defaultIntent: 'Status Update',
    defaultStatus: 'Incomplete',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'task',
    baseConfig: { taskStatus: 'pending', priority: 'normal', feedbackStyle: 'subtle' },
    motifType: 'task_incomplete',
  }),
  def({
    id: 'task_overdue',
    label: 'Task Overdue',
    category: 'productivity',
    iconName: 'event-busy',
    defaultIntent: 'Urgent Reminder',
    defaultStatus: 'Overdue',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'task',
    baseConfig: { taskStatus: 'overdue', priority: 'high', feedbackStyle: 'warning' },
    motifType: 'task_failed',
  }),
  def({
    id: 'task_failed',
    label: 'Task Failed',
    category: 'productivity',
    iconName: 'error-outline',
    defaultIntent: 'Failure Alert',
    defaultStatus: 'Failed',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'task',
    baseConfig: { taskStatus: 'failed', priority: 'high', feedbackStyle: 'warning' },
    motifType: 'task_failed',
  }),
  def({
    id: 'task_cancelled',
    label: 'Task Cancelled',
    category: 'productivity',
    iconName: 'cancel',
    defaultIntent: 'Cancellation Notice',
    defaultStatus: 'Cancelled',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'task',
    baseConfig: { taskStatus: 'cancelled', priority: 'normal', feedbackStyle: 'subtle' },
    motifType: 'task_incomplete',
  }),
  def({
    id: 'deadline_approaching',
    label: 'Task Deadline / Upcoming',
    category: 'productivity',
    iconName: 'upcoming',
    defaultIntent: 'Reminder Notification',
    defaultStatus: 'Upcoming',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'task',
    baseConfig: { taskStatus: 'upcoming', priority: 'normal', feedbackStyle: 'distinctive' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'goal_achieved',
    label: 'Goal Achieved',
    category: 'productivity',
    iconName: 'emoji-events',
    defaultIntent: 'Achievement Celebration',
    defaultStatus: 'Achieved',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'task',
    baseConfig: {
      taskStatus: 'completed',
      completionType: 'successfully_completed',
      priority: 'normal',
      feedbackStyle: 'positive',
    },
    motifType: 'goal',
  }),
  def({
    id: 'progress_update',
    label: 'Progress Update',
    category: 'productivity',
    iconName: 'update',
    defaultIntent: 'Status Update',
    defaultStatus: 'In Progress',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'task',
    baseConfig: { taskStatus: 'in_progress', priority: 'normal', feedbackStyle: 'subtle' },
    motifType: 'task_started',
  }),

  // 2. Transportation & Navigation
  def({
    id: 'cab_arrived',
    label: 'Cab Arrived',
    category: 'transportation',
    iconName: 'local-taxi',
    defaultIntent: 'Pickup Arrival Alert',
    defaultStatus: 'Arrived',
    legacyEventType: 'cab_arrival',
    baseUrgency: 'normal',
    configGroup: 'cab',
    baseConfig: { deliveryStatus: 'arrived', direction: 'unknown', timeReference: 'now', priority: 'normal' },
    motifType: 'cab_arrived',
  }),
  def({
    id: 'cab_approaching',
    label: 'Expected Cab Arrival',
    category: 'transportation',
    iconName: 'directions-car',
    defaultIntent: 'Arrival Estimate',
    defaultStatus: 'Approaching',
    legacyEventType: 'cab_arrival',
    baseUrgency: 'normal',
    configGroup: 'cab',
    baseConfig: { deliveryStatus: 'approaching', direction: 'unknown', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'cab_approaching',
  }),
  def({
    id: 'cab_delayed',
    label: 'Cab Delayed',
    category: 'transportation',
    iconName: 'departure-board',
    defaultIntent: 'Delay Notice',
    defaultStatus: 'Delayed',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'cab',
    baseConfig: { deliveryStatus: 'delayed', direction: 'unknown', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'cab_delayed',
  }),
  def({
    id: 'destination_nearby',
    label: 'Destination Nearby',
    category: 'transportation',
    iconName: 'place',
    defaultIntent: 'Navigation Arrival Cue',
    defaultStatus: 'Active',
    legacyEventType: 'navigation',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'unknown', distance: 'near', movement: 'approaching', navigationStatus: 'active', priority: 'normal' },
    motifType: 'nav_arrival',
  }),
  def({
    id: 'turn_left',
    label: 'Turn Left',
    category: 'transportation',
    iconName: 'turn-left',
    defaultIntent: 'Directional Instruction',
    defaultStatus: 'Active',
    legacyEventType: 'navigation',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'left', distance: 'unknown', movement: 'approaching', navigationStatus: 'active', priority: 'normal' },
    motifType: 'nav_left',
  }),
  def({
    id: 'turn_right',
    label: 'Turn Right',
    category: 'transportation',
    iconName: 'turn-right',
    defaultIntent: 'Directional Instruction',
    defaultStatus: 'Active',
    legacyEventType: 'navigation',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'right', distance: 'unknown', movement: 'approaching', navigationStatus: 'active', priority: 'normal' },
    motifType: 'nav_right',
  }),
  def({
    id: 'continue_straight',
    label: 'Continue Straight',
    category: 'transportation',
    iconName: 'straight',
    defaultIntent: 'Directional Instruction',
    defaultStatus: 'Active',
    legacyEventType: 'navigation',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'straight', distance: 'unknown', movement: 'approaching', navigationStatus: 'active', priority: 'normal' },
    motifType: 'nav_straight',
  }),
  def({
    id: 'nav_stop',
    label: 'Stop Movement',
    category: 'transportation',
    iconName: 'pan-tool',
    defaultIntent: 'Urgent Stop Instruction',
    defaultStatus: 'Stopped',
    legacyEventType: 'navigation',
    baseUrgency: 'high',
    configGroup: 'navigation',
    baseConfig: { direction: 'unknown', distance: 'very_near', movement: 'stationary', navigationStatus: 'stopped', priority: 'high' },
    motifType: 'nav_stop',
  }),
  def({
    id: 'wrong_direction',
    label: 'Wrong Direction',
    category: 'transportation',
    iconName: 'u-turn-left',
    defaultIntent: 'Correction Alert',
    defaultStatus: 'Off Route',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'navigation',
    baseConfig: { direction: 'behind', distance: 'unknown', movement: 'moving_away', navigationStatus: 'changed', priority: 'high' },
    motifType: 'nav_uturn',
  }),
  def({
    id: 'route_changed',
    label: 'Route Changed',
    category: 'transportation',
    iconName: 'alt-route',
    defaultIntent: 'Route Update',
    defaultStatus: 'Changed',
    legacyEventType: 'navigation',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'unknown', distance: 'unknown', movement: 'unknown', navigationStatus: 'changed', priority: 'normal' },
    motifType: 'nav_reroute',
  }),
  def({
    id: 'journey_completed',
    label: 'Journey Completed',
    category: 'transportation',
    iconName: 'flag',
    defaultIntent: 'Arrival Confirmation',
    defaultStatus: 'Completed',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'navigation',
    baseConfig: { direction: 'unknown', distance: 'very_near', movement: 'stationary', navigationStatus: 'completed', priority: 'normal' },
    motifType: 'nav_arrival',
  }),
  def({
    id: 'obstacle_ahead',
    label: 'Obstacle Ahead',
    category: 'transportation',
    iconName: 'warning-amber',
    defaultIntent: 'Hazard Caution',
    defaultStatus: 'Active',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'navigation',
    baseConfig: { direction: 'ahead', distance: 'near', movement: 'stationary', navigationStatus: 'stopped', priority: 'high' },
    motifType: 'safety_warning',
  }),

  // 3. Delivery & Shopping
  def({
    id: 'order_confirmed',
    label: 'Order Confirmed',
    category: 'delivery',
    iconName: 'check-circle-outline',
    defaultIntent: 'Confirmation Notice',
    defaultStatus: 'Confirmed',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'confirmed', deliveryLocation: 'unknown', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'task_complete',
  }),
  def({
    id: 'delivery_approaching',
    label: 'Delivery Approaching',
    category: 'delivery',
    iconName: 'local-shipping',
    defaultIntent: 'Arrival Update',
    defaultStatus: 'Approaching',
    legacyEventType: 'delivery_arrival',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'approaching', deliveryLocation: 'unknown', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'delivery_progress',
  }),
  def({
    id: 'delivery_arrived',
    label: 'Delivery Arrived',
    category: 'delivery',
    iconName: 'inventory-2',
    defaultIntent: 'Arrival Notification',
    defaultStatus: 'Arrived',
    legacyEventType: 'delivery_arrival',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'arrived', deliveryLocation: 'unknown', timeReference: 'now', priority: 'normal' },
    motifType: 'delivery_arrived',
  }),
  def({
    id: 'delivery_delayed',
    label: 'Delivery Delayed',
    category: 'delivery',
    iconName: 'schedule-send',
    defaultIntent: 'Delay Notice',
    defaultStatus: 'Delayed',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'delayed', deliveryLocation: 'unknown', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'delivery_delayed',
  }),
  def({
    id: 'package_ready_for_pickup',
    label: 'Package Ready for Pickup',
    category: 'delivery',
    iconName: 'storefront',
    defaultIntent: 'Actionable Notice',
    defaultStatus: 'Ready for Pickup',
    legacyEventType: 'delivery_arrival',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'ready_for_pickup', deliveryLocation: 'locker', timeReference: 'not_specified', priority: 'normal' },
    motifType: 'delivery_arrived',
  }),
  def({
    id: 'order_cancelled',
    label: 'Order Cancelled',
    category: 'delivery',
    iconName: 'remove-shopping-cart',
    defaultIntent: 'Cancellation Notice',
    defaultStatus: 'Cancelled',
    legacyEventType: 'warning',
    baseUrgency: 'normal',
    configGroup: 'delivery',
    baseConfig: { deliveryStatus: 'cancelled', deliveryLocation: 'unknown', timeReference: 'not_specified', priority: 'important' },
    motifType: 'payment_failed',
  }),

  // 4. Safety & Emergency
  def({
    id: 'danger_ahead',
    label: 'Danger Ahead',
    category: 'safety',
    iconName: 'warning-amber',
    defaultIntent: 'Safety Warning',
    defaultStatus: 'Active Hazard',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'front', threatLevel: 'high', distance: 'near', alertType: 'warning', suggestedResponse: 'unknown' },
    motifType: 'safety_warning',
  }),
  def({
    id: 'approaching_behind',
    label: 'Approaching Safety Alert',
    category: 'safety',
    iconName: 'sensors',
    defaultIntent: 'Warning Alert',
    defaultStatus: 'Active Warning',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'behind', threatLevel: 'high', distance: 'near', alertType: 'warning', suggestedResponse: 'unknown' },
    motifType: 'safety_warning',
  }),
  def({
    id: 'approaching_left',
    label: 'Approaching From Left',
    category: 'safety',
    iconName: 'west',
    defaultIntent: 'Directional Safety Warning',
    defaultStatus: 'Active Warning',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'left', threatLevel: 'high', distance: 'near', alertType: 'warning', suggestedResponse: 'unknown' },
    motifType: 'safety_warning',
  }),
  def({
    id: 'approaching_right',
    label: 'Approaching From Right',
    category: 'safety',
    iconName: 'east',
    defaultIntent: 'Directional Safety Warning',
    defaultStatus: 'Active Warning',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'right', threatLevel: 'high', distance: 'near', alertType: 'warning', suggestedResponse: 'unknown' },
    motifType: 'safety_warning',
  }),
  def({
    id: 'emergency_alert',
    label: 'Emergency Alert',
    category: 'safety',
    iconName: 'emergency',
    defaultIntent: 'Critical Emergency',
    defaultStatus: 'Critical',
    legacyEventType: 'warning',
    baseUrgency: 'critical',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'unknown', threatLevel: 'critical', distance: 'near', alertType: 'emergency', suggestedResponse: 'seek_shelter' },
    motifType: 'safety_emergency',
  }),
  def({
    id: 'fire_warning',
    label: 'Fire Warning',
    category: 'safety',
    iconName: 'local-fire-department',
    defaultIntent: 'Evacuation Emergency',
    defaultStatus: 'Critical',
    legacyEventType: 'warning',
    baseUrgency: 'critical',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'unknown', threatLevel: 'critical', distance: 'near', alertType: 'emergency', suggestedResponse: 'move_away' },
    motifType: 'safety_emergency',
  }),
  def({
    id: 'security_alert',
    label: 'Security Alert',
    category: 'safety',
    iconName: 'gpp-maybe',
    defaultIntent: 'Security Warning',
    defaultStatus: 'Attention Required',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'unknown', threatLevel: 'high', distance: 'unknown', alertType: 'warning', suggestedResponse: 'be_aware' },
    motifType: 'safety_warning',
  }),
  def({
    id: 'immediate_stop',
    label: 'Immediate Stop',
    category: 'safety',
    iconName: 'stop-circle',
    defaultIntent: 'Stop Immediately',
    defaultStatus: 'Critical Stop',
    legacyEventType: 'warning',
    baseUrgency: 'critical',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'front', threatLevel: 'critical', distance: 'near', alertType: 'emergency', suggestedResponse: 'stop' },
    motifType: 'nav_stop',
  }),
  def({
    id: 'all_clear',
    label: 'All Clear',
    category: 'safety',
    iconName: 'verified-user',
    defaultIntent: 'Safety Resolved',
    defaultStatus: 'Safe / Resolved',
    legacyEventType: 'success',
    baseUrgency: 'low',
    configGroup: 'safety',
    baseConfig: { threatDirection: 'unknown', threatLevel: 'low', distance: 'unknown', alertType: 'all_clear', suggestedResponse: 'unknown' },
    motifType: 'safety_clear',
  }),

  // 5. Communication & Social
  def({
    id: 'incoming_call',
    label: 'Incoming Call',
    category: 'communication',
    iconName: 'call',
    defaultIntent: 'Real-Time Call Alert',
    defaultStatus: 'Ringing',
    legacyEventType: 'notification',
    baseUrgency: 'high',
    configGroup: 'call',
    baseConfig: { callType: 'incoming', callerImportance: 'normal', notificationStyle: 'distinctive' },
    motifType: 'call_incoming',
  }),
  def({
    id: 'missed_call',
    label: 'Missed Call',
    category: 'communication',
    iconName: 'phone-missed',
    defaultIntent: 'Follow-Up Notice',
    defaultStatus: 'Missed',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'call',
    baseConfig: { callType: 'missed', callerImportance: 'normal', notificationStyle: 'subtle' },
    motifType: 'call_missed',
  }),
  def({
    id: 'important_message',
    label: 'Important Message',
    category: 'communication',
    iconName: 'mark-email-unread',
    defaultIntent: 'Priority Communication',
    defaultStatus: 'Unread',
    legacyEventType: 'notification',
    baseUrgency: 'high',
    configGroup: 'message',
    baseConfig: { priority: 'important', messageAction: 'reply_required', notificationStyle: 'distinctive' },
    motifType: 'message_important',
  }),
  def({
    id: 'urgent_message',
    label: 'Urgent Message',
    category: 'communication',
    iconName: 'priority-high',
    defaultIntent: 'Urgent Communication',
    defaultStatus: 'Urgent',
    legacyEventType: 'notification',
    baseUrgency: 'high',
    configGroup: 'message',
    baseConfig: { priority: 'urgent', messageAction: 'reply_required', notificationStyle: 'distinctive' },
    motifType: 'message_important',
  }),
  def({
    id: 'someone_waiting',
    label: 'Someone Is Waiting',
    category: 'communication',
    iconName: 'person-pin-circle',
    defaultIntent: 'In-Person Alert',
    defaultStatus: 'Waiting Now',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'message',
    baseConfig: { priority: 'important', messageAction: 'acknowledge', notificationStyle: 'distinctive' },
    motifType: 'cab_arrived',
  }),
  def({
    id: 'meeting_invitation',
    label: 'Meeting Invitation',
    category: 'communication',
    iconName: 'event',
    defaultIntent: 'Scheduling Invite',
    defaultStatus: 'Invited',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'upcoming', timeRemaining: 'not_specified', reminderPriority: 'normal' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'reply_required',
    label: 'Reply Required',
    category: 'communication',
    iconName: 'reply',
    defaultIntent: 'Action Prompt',
    defaultStatus: 'Awaiting Reply',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'message',
    baseConfig: { priority: 'important', messageAction: 'reply_required', notificationStyle: 'distinctive' },
    motifType: 'message_important',
  }),
  def({
    id: 'message_received',
    label: 'Message Received',
    category: 'communication',
    iconName: 'chat',
    defaultIntent: 'Standard Message Notice',
    defaultStatus: 'Received',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'message',
    baseConfig: { priority: 'normal', messageAction: 'none', notificationStyle: 'subtle' },
    motifType: 'message_standard',
  }),

  // 6. Time & Scheduling
  def({
    id: 'appointment_reminder',
    label: 'Appointment Reminder',
    category: 'scheduling',
    iconName: 'event-note',
    defaultIntent: 'Schedule Reminder',
    defaultStatus: 'Upcoming',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'upcoming', timeRemaining: 'not_specified', reminderPriority: 'normal' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'meeting_starting_soon',
    label: 'Meeting Starting Soon',
    category: 'scheduling',
    iconName: 'groups',
    defaultIntent: 'Pre-Meeting Alert',
    defaultStatus: 'Starting Soon',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'starting_soon', timeRemaining: 'soon', reminderPriority: 'important' },
    motifType: 'reminder_urgent',
  }),
  def({
    id: 'event_starting',
    label: 'Event Starting Now',
    category: 'scheduling',
    iconName: 'notifications-active',
    defaultIntent: 'Start Alert',
    defaultStatus: 'Started',
    legacyEventType: 'notification',
    baseUrgency: 'high',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'started', timeRemaining: 'now', reminderPriority: 'important' },
    motifType: 'reminder_urgent',
  }),
  def({
    id: 'break_time',
    label: 'Break Time Reminder',
    category: 'scheduling',
    iconName: 'coffee',
    defaultIntent: 'Wellness Pause',
    defaultStatus: 'Due Now',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'started', timeRemaining: 'now', reminderPriority: 'normal' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'scheduled_event_completed',
    label: 'Scheduled Event Completed',
    category: 'scheduling',
    iconName: 'event-available',
    defaultIntent: 'Completion Notice',
    defaultStatus: 'Completed',
    legacyEventType: 'task_complete',
    baseUrgency: 'normal',
    configGroup: 'scheduling',
    baseConfig: { scheduleStatus: 'completed', timeRemaining: 'not_specified', reminderPriority: 'normal' },
    motifType: 'task_complete',
  }),

  // 7. Health & Fitness
  def({
    id: 'workout_started',
    label: 'Workout Started',
    category: 'health',
    iconName: 'fitness-center',
    defaultIntent: 'Activity Tracking',
    defaultStatus: 'Started',
    legacyEventType: 'notification',
    baseUrgency: 'normal',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'started', timeRemaining: 'now', reminderPriority: 'normal' },
    motifType: 'task_started',
  }),
  def({
    id: 'workout_completed',
    label: 'Workout Completed',
    category: 'health',
    iconName: 'sports-score',
    defaultIntent: 'Success Celebration',
    defaultStatus: 'Completed',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'completed', timeRemaining: 'not_specified', reminderPriority: 'normal' },
    motifType: 'goal',
  }),
  def({
    id: 'exercise_reminder',
    label: 'Exercise Reminder',
    category: 'health',
    iconName: 'directions-run',
    defaultIntent: 'Activity Reminder',
    defaultStatus: 'Reminder Due',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'reminder', timeRemaining: 'now', reminderPriority: 'normal' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'water_reminder',
    label: 'Hydration Reminder',
    category: 'health',
    iconName: 'water-drop',
    defaultIntent: 'Gentle Health Reminder',
    defaultStatus: 'Reminder Due',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'reminder', timeRemaining: 'now', reminderPriority: 'low' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'medication_reminder',
    label: 'Medication Reminder',
    category: 'health',
    iconName: 'medication',
    defaultIntent: 'Important Health Reminder',
    defaultStatus: 'Reminder Due',
    legacyEventType: 'notification',
    baseUrgency: 'high',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'reminder', timeRemaining: 'now', reminderPriority: 'important' },
    motifType: 'reminder_urgent',
  }),
  def({
    id: 'rest_reminder',
    label: 'Rest Reminder',
    category: 'health',
    iconName: 'bedtime',
    defaultIntent: 'Gentle Rest Prompt',
    defaultStatus: 'Reminder Due',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'reminder', timeRemaining: 'now', reminderPriority: 'low' },
    motifType: 'reminder_gentle',
  }),
  def({
    id: 'fitness_goal_achieved',
    label: 'Fitness Goal Achieved',
    category: 'health',
    iconName: 'workspace-premium',
    defaultIntent: 'Milestone Achievement',
    defaultStatus: 'Achieved',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'health',
    baseConfig: { wellnessStatus: 'completed', timeRemaining: 'not_specified', reminderPriority: 'normal' },
    motifType: 'goal',
  }),

  // 8. Finance & Transactions
  def({
    id: 'money_received',
    label: 'Money Received',
    category: 'finance',
    iconName: 'account-balance-wallet',
    defaultIntent: 'Credit Confirmation',
    defaultStatus: 'Received',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'successful', transactionType: 'received', paymentImportance: 'normal', feedbackStyle: 'confirmation' },
    motifType: 'payment_success',
  }),
  def({
    id: 'money_sent',
    label: 'Money Sent',
    category: 'finance',
    iconName: 'send',
    defaultIntent: 'Transfer Confirmation',
    defaultStatus: 'Sent',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'successful', transactionType: 'sent', paymentImportance: 'normal', feedbackStyle: 'confirmation' },
    motifType: 'payment_success',
  }),
  def({
    id: 'payment_successful',
    label: 'Payment Successful',
    category: 'finance',
    iconName: 'paid',
    defaultIntent: 'Transaction Confirmation',
    defaultStatus: 'Successful',
    legacyEventType: 'success',
    baseUrgency: 'normal',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'successful', transactionType: 'purchase', paymentImportance: 'normal', feedbackStyle: 'confirmation' },
    motifType: 'payment_success',
  }),
  def({
    id: 'payment_failed',
    label: 'Payment Failed',
    category: 'finance',
    iconName: 'credit-card-off',
    defaultIntent: 'Transaction Error Alert',
    defaultStatus: 'Failed',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'failed', transactionType: 'purchase', paymentImportance: 'important', feedbackStyle: 'error' },
    motifType: 'payment_failed',
  }),
  def({
    id: 'transaction_pending',
    label: 'Transaction Pending',
    category: 'finance',
    iconName: 'hourglass-top',
    defaultIntent: 'Status Update',
    defaultStatus: 'Pending',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'pending', transactionType: 'unknown', paymentImportance: 'normal', feedbackStyle: 'subtle' },
    motifType: 'payment_pending',
  }),
  def({
    id: 'low_balance_alert',
    label: 'Low Balance Alert',
    category: 'finance',
    iconName: 'account-balance',
    defaultIntent: 'Financial Caution',
    defaultStatus: 'Low Balance',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'payment',
    baseConfig: { transactionStatus: 'low_balance', transactionType: 'balance_alert', paymentImportance: 'important', feedbackStyle: 'warning' },
    motifType: 'payment_failed',
  }),

  // 9. Device & Technology
  def({
    id: 'battery_low',
    label: 'Battery Low',
    category: 'device',
    iconName: 'battery-alert',
    defaultIntent: 'Device Power Warning',
    defaultStatus: 'Low Battery',
    legacyEventType: 'warning',
    baseUrgency: 'normal',
    configGroup: 'device',
    baseConfig: { deviceState: 'low_battery', severity: 'warning', notificationStyle: 'distinctive' },
    motifType: 'device_warning',
  }),
  def({
    id: 'device_connected',
    label: 'Device Connected',
    category: 'device',
    iconName: 'bluetooth-connected',
    defaultIntent: 'Connection Notice',
    defaultStatus: 'Connected',
    legacyEventType: 'success',
    baseUrgency: 'low',
    configGroup: 'device',
    baseConfig: { deviceState: 'connected', severity: 'info', notificationStyle: 'positive' },
    motifType: 'device_info',
  }),
  def({
    id: 'device_disconnected',
    label: 'Device Disconnected',
    category: 'device',
    iconName: 'link-off',
    defaultIntent: 'Disconnection Alert',
    defaultStatus: 'Disconnected',
    legacyEventType: 'warning',
    baseUrgency: 'normal',
    configGroup: 'device',
    baseConfig: { deviceState: 'disconnected', severity: 'warning', notificationStyle: 'distinctive' },
    motifType: 'device_warning',
  }),
  def({
    id: 'charging_completed',
    label: 'Charging Completed',
    category: 'device',
    iconName: 'battery-charging-full',
    defaultIntent: 'Completion Notice',
    defaultStatus: 'Fully Charged',
    legacyEventType: 'success',
    baseUrgency: 'low',
    configGroup: 'device',
    baseConfig: { deviceState: 'charged', severity: 'info', notificationStyle: 'positive' },
    motifType: 'task_complete',
  }),
  def({
    id: 'network_disconnected',
    label: 'Network Disconnected',
    category: 'device',
    iconName: 'wifi-off',
    defaultIntent: 'Connectivity Alert',
    defaultStatus: 'Offline',
    legacyEventType: 'warning',
    baseUrgency: 'normal',
    configGroup: 'device',
    baseConfig: { deviceState: 'disconnected', severity: 'warning', notificationStyle: 'distinctive' },
    motifType: 'device_warning',
  }),
  def({
    id: 'system_error',
    label: 'System Error',
    category: 'device',
    iconName: 'bug-report',
    defaultIntent: 'Error Notification',
    defaultStatus: 'Error',
    legacyEventType: 'warning',
    baseUrgency: 'high',
    configGroup: 'device',
    baseConfig: { deviceState: 'error', severity: 'error', notificationStyle: 'distinctive' },
    motifType: 'payment_failed',
  }),
  def({
    id: 'download_completed',
    label: 'Download Completed',
    category: 'device',
    iconName: 'download-done',
    defaultIntent: 'Completion Notice',
    defaultStatus: 'Completed',
    legacyEventType: 'success',
    baseUrgency: 'low',
    configGroup: 'device',
    baseConfig: { deviceState: 'download_complete', severity: 'info', notificationStyle: 'positive' },
    motifType: 'task_complete',
  }),

  // 10. General & Unknown
  def({
    id: 'general_info',
    label: 'General Information',
    category: 'general',
    iconName: 'info-outline',
    defaultIntent: 'Informational Update',
    defaultStatus: 'Informational',
    legacyEventType: 'notification',
    baseUrgency: 'low',
    configGroup: 'general',
    baseConfig: { priority: 'normal', notificationStyle: 'subtle' },
    motifType: 'message_standard',
  }),
  def({
    id: 'unknown',
    label: 'Unclear / Choose Meaning',
    category: 'unknown',
    iconName: 'help-outline',
    defaultIntent: 'Clarification Required',
    defaultStatus: 'Uncertain',
    legacyEventType: 'unknown',
    baseUrgency: 'normal',
    configGroup: 'unknown',
    baseConfig: { priority: 'normal' },
    motifType: 'none',
  }),
]) as Record<RichEventId, EventDefinition>;

export function getEventDefinition(eventId: RichEventId): EventDefinition {
  return EVENT_REGISTRY[eventId] ?? EVENT_REGISTRY.unknown;
}

export function getEventFieldsForSchema(
  eventId: RichEventId,
  values: EventConfigValues,
  context: ExtractedMessageContext | null
): EventConfigFieldSpec[] {
  const defItem = getEventDefinition(eventId);
  const groupFields = FIELD_SPECS[defItem.configGroup] ?? FIELD_SPECS.general;
  return groupFields.filter((f) => !f.showWhen || f.showWhen(values, context));
}

export function getAllEventOptionsForPicker(): {
  id: RichEventId;
  label: string;
  categoryLabel: string;
}[] {
  return (Object.values(EVENT_REGISTRY) as EventDefinition[])
    .filter((item) => item.id !== 'unknown')
    .map((item) => ({
      id: item.id,
      label: item.label,
      categoryLabel: EVENT_CATEGORY_META[item.category].label,
    }));
}

/**
 * Builds an honest initial configuration map using ONLY extracted evidence.
 * Never invents missing spatial or contextual attributes.
 */
export function buildInitialConfigForEvent(
  eventId: RichEventId,
  context: ExtractedMessageContext | null
): EventConfigValues {
  const defItem = getEventDefinition(eventId);
  const next: EventConfigValues = { ...defItem.baseConfig };

  if (!context) return next;

  const groupFields = FIELD_SPECS[defItem.configGroup] ?? [];
  const allowedKeys = new Set<ConfigFieldKey>(groupFields.map((f) => f.key));

  // Populate task fields faithfully
  if (allowedKeys.has('taskStatus')) {
    if (context.eventStatusLabel === 'incomplete') next.taskStatus = 'pending';
    else if (context.eventStatusLabel === 'overdue') next.taskStatus = 'overdue';
    else if (context.eventStatusLabel === 'failed') next.taskStatus = 'failed';
    else if (context.eventStatusLabel === 'cancelled') next.taskStatus = 'cancelled';
    else if (context.eventStatusLabel === 'upcoming') next.taskStatus = 'upcoming';
    else if (context.eventStatusLabel === 'in_progress') next.taskStatus = 'in_progress';
  }

  if (allowedKeys.has('completionType')) {
    if (
      /\b(issue|problem|warning|error|partial|partially|mostly)\b/i.test(context.normalizedText)
    ) {
      next.taskStatus = 'partially_completed';
      next.completionType = 'completed_with_issues';
    }
  }

  // Populate navigation / safety direction ONLY when explicitly extracted
  if (allowedKeys.has('direction') && context.spatial.direction) {
    const mapped = context.spatial.direction === 'front' ? 'ahead' : context.spatial.direction;
    if (mapped !== 'none') next.direction = mapped;
  }

  if (allowedKeys.has('threatDirection') && context.spatial.direction) {
    const mapped =
      context.spatial.direction === 'ahead' || context.spatial.direction === 'straight'
        ? 'front'
        : context.spatial.direction;
    if (mapped !== 'none') next.threatDirection = mapped;
  }

  if (allowedKeys.has('distance') && context.spatial.distance) {
    next.distance = context.spatial.distance;
  }

  if (allowedKeys.has('movement') && context.spatial.movement) {
    next.movement = context.spatial.movement;
  }

  if (allowedKeys.has('deliveryLocation') && context.spatial.locationLabel) {
    next.deliveryLocation = context.spatial.locationLabel;
  }

  if (allowedKeys.has('suggestedResponse') && context.suggestedResponse) {
    next.suggestedResponse = context.suggestedResponse;
  }

  if (allowedKeys.has('timeReference')) {
    if (context.timeReference.band === 'immediate') next.timeReference = 'now';
    else if (context.timeReference.raw) next.timeReference = 'extracted';
    else next.timeReference = 'not_specified';
  }

  if (allowedKeys.has('timeRemaining')) {
    if (context.timeReference.band === 'immediate') next.timeRemaining = 'now';
    else if (context.timeReference.band === 'soon') next.timeRemaining = 'soon';
    else if (context.timeReference.raw) next.timeRemaining = 'extracted';
    else next.timeRemaining = 'not_specified';
  }

  if (context.urgencyHint) {
    if (allowedKeys.has('priority')) {
      const priorityField = groupFields.find((f) => f.key === 'priority');
      const allowedValues = new Set(priorityField?.options.map((o) => o.value) ?? []);
      const isUrgentWord = /\b(urgent|asap|emergency|immediately)\b/i.test(context.normalizedText);

      if (context.urgencyHint === 'critical' || (isUrgentWord && allowedValues.has('urgent'))) {
        next.priority = allowedValues.has('urgent')
          ? 'urgent'
          : allowedValues.has('important')
            ? 'important'
            : allowedValues.has('high')
              ? 'high'
              : next.priority;
      } else if (context.urgencyHint === 'high') {
        next.priority = allowedValues.has('important')
          ? 'important'
          : allowedValues.has('high')
            ? 'high'
            : next.priority;
      } else if (allowedValues.has(context.urgencyHint)) {
        next.priority = context.urgencyHint;
      }
    }
    if (allowedKeys.has('threatLevel')) {
      next.threatLevel = context.urgencyHint;
    }
    if (allowedKeys.has('callerImportance') && context.urgencyHint === 'high') {
      next.callerImportance = 'urgent';
    }
    if (allowedKeys.has('reminderPriority') && context.urgencyHint === 'high') {
      next.reminderPriority = 'important';
    }
  }

  return next;
}

/**
 * Reconciles dropdown configuration when the user changes Event Type manually:
 * regenerates the field schema from the new event, discards ALL incompatible fields,
 * and preserves shared valid values cleanly.
 */
export function reconcileConfigOnEventChange(
  _prevEventId: RichEventId,
  newEventId: RichEventId,
  prevValues: EventConfigValues,
  context: ExtractedMessageContext | null
): EventConfigValues {
  const defItem = getEventDefinition(newEventId);
  const targetFields = FIELD_SPECS[defItem.configGroup] ?? [];
  const next = buildInitialConfigForEvent(newEventId, context);

  for (const field of targetFields) {
    const prevVal = prevValues[field.key];
    if (!prevVal) continue;
    // Never retain incompatible values or carry old event's explicit status over to a different domain event
    const isStatusField =
      field.key === 'taskStatus' ||
      field.key === 'deliveryStatus' ||
      field.key === 'transactionStatus' ||
      field.key === 'scheduleStatus' ||
      field.key === 'deviceState' ||
      field.key === 'wellnessStatus' ||
      field.key === 'navigationStatus' ||
      field.key === 'callType';
    if (isStatusField) continue;

    if (field.options.some((opt) => opt.value === prevVal)) {
      next[field.key] = prevVal;
    }
  }

  return next;
}
