import { parseNavigationInstruction } from '@/features/notifications/parser';
import {
  NotificationCategory,
  ParsedNavigationInstruction,
  ValidatedRawNotification,
} from '@/schemas/notification';
import {
  PLAYBACK_PRIORITY,
  PlaybackPriority,
  StandardSignalId,
} from '@/types/haptics';

export interface NotificationClassification {
  category: NotificationCategory;
  signalId: StandardSignalId | null;
  priority: PlaybackPriority;
  confidence: number;
  isEmergency: boolean;
  requiresFallback: boolean;
  reason: string;
  normalizedTitle: string;
  normalizedBody: string;
  accessibleSummary: string;
  navigation?: ParsedNavigationInstruction | null;
}

const NAVIGATION_PACKAGES = new Set([
  'com.google.android.apps.maps',
  'com.waze',
  'net.osmand',
  'net.osmand.plus',
  'com.here.app.maps',
  'com.mapfactor.navigator',
]);

const MESSAGING_PACKAGES = new Set([
  'com.whatsapp',
  'com.whatsapp.w4b',
  'com.google.android.apps.messaging',
  'com.android.mms',
  'com.samsung.android.messaging',
  'org.telegram.messenger',
  'org.thoughtcrime.securesms',
  'com.Slack',
  'com.discord',
  'com.facebook.orca',
]);

const DIALER_PACKAGES = new Set([
  'com.google.android.dialer',
  'com.android.dialer',
  'com.samsung.android.dialer',
  'com.android.server.telecom',
]);

const CALENDAR_PACKAGES = new Set([
  'com.google.android.calendar',
  'com.samsung.android.calendar',
  'com.android.calendar',
  'com.google.android.deskclock',
]);

export function normalizeNotificationText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/**
 * Deterministic on-device classifier converting validated Android notifications into
 * safe HapticLang categories and standardized signals without sending private text to any remote AI.
 */
export function classifyIncomingNotification(
  raw: ValidatedRawNotification
): NotificationClassification {
  const normalizedTitle = normalizeNotificationText(raw.title);
  const rawBody =
    raw.bigText || raw.text || raw.textLines[raw.textLines.length - 1] || raw.subText || '';
  const normalizedBody = normalizeNotificationText(rawBody);
  const combined = normalizeNotificationText(`${normalizedTitle} ${normalizedBody}`).toLowerCase();
  const pkg = raw.packageName.toLowerCase();
  const androidCat = (raw.category ?? '').toLowerCase();

  // 1. Critical Emergency Alerts (Cell Broadcasts, severe weather, emergency triggers)
  if (
    pkg.includes('cellbroadcast') ||
    androidCat === 'alarm' ||
    /\b(emergency alert|amber alert|extreme threat|severe weather warning|earthquake|evacuate|critical alert|fire alarm|sos)\b/.test(
      combined
    )
  ) {
    return {
      category: 'emergency',
      signalId: 'EMERGENCY',
      priority: PLAYBACK_PRIORITY.EMERGENCY,
      confidence: 0.96,
      isEmergency: true,
      requiresFallback: false,
      reason: 'Matched critical safety or emergency alert indicator.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Emergency alert from ${raw.appName}: ${normalizedTitle || normalizedBody}`.trim(),
    };
  }

  // 2. Incoming Calls vs Missed Calls
  const isMissedCall = /\b(missed call|voicemail|missed video call)\b/.test(combined);
  if (
    !isMissedCall &&
    (androidCat === 'call' ||
      DIALER_PACKAGES.has(pkg) ||
      /\b(incoming call|incoming voice call|incoming video call|is calling)\b/.test(combined))
  ) {
    return {
      category: 'incoming_call',
      signalId: 'CALL',
      priority: PLAYBACK_PRIORITY.NAVIGATION_CALL,
      confidence: 0.95,
      isEmergency: false,
      requiresFallback: false,
      reason: 'Matched active incoming phone or voice call.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Incoming call from ${normalizedTitle || raw.appName}.`,
    };
  }

  // 3. Navigation Updates (Phase 3 deterministic direction, distance, negation & safety parser)
  const navParsed = parseNavigationInstruction(`${normalizedTitle} ${normalizedBody}`.trim());
  const isNavSource =
    androidCat === 'navigation' ||
    NAVIGATION_PACKAGES.has(pkg) ||
    pkg.includes('maps') ||
    (navParsed.isNavigationCue && (navParsed.action !== null || navParsed.negated || navParsed.ambiguous));

  if (isNavSource) {
    if (navParsed.requiresFallback || !navParsed.action) {
      return {
        category: 'navigation',
        signalId: null,
        priority: PLAYBACK_PRIORITY.URGENT_NAVIGATION,
        confidence: navParsed.confidence,
        isEmergency: false,
        requiresFallback: true,
        reason: navParsed.reason,
        normalizedTitle,
        normalizedBody,
        accessibleSummary: `${raw.appName} navigation alert: ${normalizedTitle} ${normalizedBody}`.trim(),
        navigation: navParsed,
      };
    }

    const navPriority =
      navParsed.action === 'NAV_CANCELLED'
        ? PLAYBACK_PRIORITY.MESSAGE_REMINDER
        : navParsed.timingBand === 'immediate' || navParsed.action === 'STOP'
          ? PLAYBACK_PRIORITY.URGENT_NAVIGATION
          : PLAYBACK_PRIORITY.NAVIGATION_CALL;

    return {
      category: 'navigation',
      signalId: navParsed.action,
      priority: navPriority,
      confidence: navParsed.confidence,
      isEmergency: false,
      requiresFallback: false,
      reason: navParsed.reason,
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `${raw.appName}: ${navParsed.normalizedText}`.trim(),
      navigation: navParsed,
    };
  }

  // 4. Reminders & Calendar Events
  if (
    androidCat === 'reminder' ||
    androidCat === 'event' ||
    CALENDAR_PACKAGES.has(pkg) ||
    /\b(reminder|calendar|meeting starts|appointment|due today|timer|alarm snoozed)\b/.test(combined)
  ) {
    return {
      category: 'reminder',
      signalId: 'REMINDER',
      priority: PLAYBACK_PRIORITY.MESSAGE_REMINDER,
      confidence: 0.88,
      isEmergency: false,
      requiresFallback: false,
      reason: 'Matched reminder, calendar event, or timer notification.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Reminder from ${raw.appName}: ${normalizedTitle || normalizedBody}`.trim(),
    };
  }

  // 5. Important Messages (Missed call, OTP/verification, urgent priority keywords)
  if (
    isMissedCall ||
    /\b(urgent|asap|right away|immediately|otp|one[- ]time password|verification code|security code|fraud alert|hospital)\b/.test(
      combined
    )
  ) {
    return {
      category: 'important_message',
      signalId: 'IMPORTANT_MESSAGE',
      priority: PLAYBACK_PRIORITY.MESSAGE_REMINDER,
      confidence: 0.87,
      isEmergency: false,
      requiresFallback: false,
      reason: 'Matched high-priority message or urgent keyword.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Important message from ${raw.appName}: ${normalizedTitle || normalizedBody}`.trim(),
    };
  }

  // 6. Standard Messages (SMS / WhatsApp / Chat)
  if (
    androidCat === 'msg' ||
    androidCat === 'email' ||
    MESSAGING_PACKAGES.has(pkg) ||
    pkg.includes('messaging') ||
    pkg.includes('sms') ||
    pkg.includes('mail')
  ) {
    return {
      category: 'message',
      signalId: 'MESSAGE',
      priority: PLAYBACK_PRIORITY.MESSAGE_REMINDER,
      confidence: 0.88,
      isEmergency: false,
      requiresFallback: false,
      reason: 'Matched messaging or email application.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Message from ${normalizedTitle || raw.appName}: ${normalizedBody}`.trim(),
    };
  }

  // 7. System / App Alerts vs General Notifications
  if (androidCat === 'err' || androidCat === 'sys' || /\b(warning|failed|low battery|disconnected|alert)\b/.test(combined)) {
    return {
      category: 'app_alert',
      signalId: 'DANGER',
      priority: PLAYBACK_PRIORITY.MESSAGE_REMINDER,
      confidence: 0.78,
      isEmergency: false,
      requiresFallback: false,
      reason: 'Matched system or warning alert.',
      normalizedTitle,
      normalizedBody,
      accessibleSummary: `Alert from ${raw.appName}: ${normalizedTitle || normalizedBody}`.trim(),
    };
  }

  return {
    category: 'general',
    signalId: 'GENERAL_NOTIFICATION',
    priority: PLAYBACK_PRIORITY.GENERAL,
    confidence: 0.75,
    isEmergency: false,
    requiresFallback: false,
    reason: 'Classified as standard app notification.',
    normalizedTitle,
    normalizedBody,
    accessibleSummary: `Notification from ${raw.appName}: ${normalizedTitle || normalizedBody}`.trim(),
  };
}
