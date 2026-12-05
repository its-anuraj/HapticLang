import { encodeStandardSignal, composeNavigationSignal } from '@/features/haptics/engine/hapticEngine';
import { LessonProgressRecord } from '@/schemas/learning';
import { HapticEnginePattern } from '@/types/haptics';

export type CurriculumLevelId =
  | 'level-1'
  | 'level-2'
  | 'level-3'
  | 'level-4'
  | 'level-5';

export interface LessonChoice {
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export interface CurriculumLesson {
  lessonId: string;
  levelId: CurriculumLevelId;
  order: number;
  title: string;
  summary: string;
  conceptExplanation: string;
  feelingHint: string;
  realWorldUseCase: string;
  spokenScript: string;
  primaryPattern: HapticEnginePattern;
  contrastPattern: HapticEnginePattern | null;
  contrastExplanation: string | null;
  questionPrompt: string;
  choices: LessonChoice[];
}

export interface CurriculumLevel {
  id: CurriculumLevelId;
  levelNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortTitle: string;
  description: string;
  skillGoal: string;
  iconName:
    | 'touch-app'
    | 'explore'
    | 'speed'
    | 'notifications-active'
    | 'psychology';
  lessons: CurriculumLesson[];
}

export interface LevelProgressSummary {
  levelId: CurriculumLevelId;
  completedLessons: number;
  inProgressLessons: number;
  totalLessons: number;
  percentComplete: number;
  status: 'not_started' | 'in_progress' | 'completed';
}

export interface CurriculumOverview {
  totalLessons: number;
  completedLessons: number;
  percentComplete: number;
  recommendedLevelId: CurriculumLevelId;
  recommendedLessonId: string;
  byLevel: Record<CurriculumLevelId, LevelProgressSummary>;
}

const sig = encodeStandardSignal;

export const HAPTIC_CURRICULUM_LEVELS: CurriculumLevel[] = [
  {
    id: 'level-1',
    levelNumber: 1,
    title: 'Basic Tactile Grammar',
    shortTitle: 'Basics',
    description:
      'Learn how pulse lengths (short, medium, long) and clear pause gaps carry meaning without needing eyes or ears.',
    skillGoal: 'Distinguish calm confirmation holds from everyday alerts and firm stops.',
    iconName: 'touch-app',
    lessons: [
      {
        lessonId: 'l1_confirmation',
        levelId: 'level-1',
        order: 1,
        title: 'Light Tap & Warm Confirmation Hold',
        summary: 'Learn how rising from a short tap into a calm hold signals success.',
        conceptExplanation:
          'HapticLang builds meaning through duration contours, not just tap counts. Confirmation starts with one soft 110 ms tap, pauses briefly, then settles into a steady 360 ms hold.',
        feelingHint: 'Feels like a gentle checkmark: quick tick up, calm steady hold.',
        realWorldUseCase: 'Action completed, voice command accepted, or booking confirmed.',
        spokenScript:
          'Lesson 1.1: Confirmation. Expect one light tap followed by a calm long hold, meaning success.',
        primaryPattern: sig('CONFIRMATION'),
        contrastPattern: sig('GENERAL_NOTIFICATION'),
        contrastExplanation:
          'General Notification uses two equal medium pulses, whereas Confirmation rises sharply from short to long.',
        questionPrompt:
          'Play the target vibration blindly. Which tactile contour matches what you just felt?',
        choices: [
          {
            label: 'Confirmation — light tap into warm hold',
            isCorrect: true,
            feedback: 'Correct! The ascending short-to-long shape signals confirmed success.',
          },
          {
            label: 'Stop — heavy double block and firm lock',
            isCorrect: false,
            feedback: 'Stop uses rapid heavy beats before a maximum-strength hold, not a soft rise.',
          },
          {
            label: 'Turn Left — two crisp knocks then long turn',
            isCorrect: false,
            feedback: 'Turn Left opens with two matching short taps instead of one light tap.',
          },
        ],
      },
      {
        lessonId: 'l1_ping_vs_stop',
        levelId: 'level-1',
        order: 2,
        title: 'Everyday Notification vs Firm Stop',
        summary: 'Tell relaxed medium taps apart from heavy warning holds.',
        conceptExplanation:
          'Routine pings stay lighter and evenly balanced (180 ms double beats). Safety commands like Stop pack heavy double blocks with tight 65 ms gaps leading to a long firm 420 ms lock.',
        feelingHint: 'General feels relaxed and brief; Stop feels dense, forceful, and unmistakable.',
        realWorldUseCase: 'Ignore non-urgent app banners safely while freezing immediately on Stop cues.',
        spokenScript:
          'Lesson 1.2: General Notification versus Stop. Notice how General Notification feels even and calm.',
        primaryPattern: sig('GENERAL_NOTIFICATION'),
        contrastPattern: sig('STOP'),
        contrastExplanation:
          'Notice how Stop hits much harder and holds solidly at the end compared to General Notification.',
        questionPrompt: 'Feel the pattern carefully. Which alert did you experience?',
        choices: [
          {
            label: 'General Notification — balanced medium double tap',
            isCorrect: true,
            feedback: 'Well spotted! Even medium beats mean a routine background notification.',
          },
          {
            label: 'Stop Immediately — forceful triple hold',
            isCorrect: false,
            feedback: 'Stop ends with a long heavy lock rather than two gentle taps.',
          },
          {
            label: 'Emergency SOS — rapid high-speed staccato',
            isCorrect: false,
            feedback: 'Emergency uses fast urgent bursts rather than two soft balanced beats.',
          },
        ],
      },
      {
        lessonId: 'l1_reminder_vs_danger',
        levelId: 'level-1',
        order: 3,
        title: 'Spaced Reminder vs Sharp Warning',
        summary: 'Feel how gap spacing conveys urgency even with similar beat counts.',
        conceptExplanation:
          'Reminders breathe with clear 120 ms pauses before a warm chime hold. Hazard alerts squeeze sharp 65 ms gaps together with rising punch.',
        feelingHint: 'Wider pauses slow down urgency; tight rapid gaps raise alertness instantly.',
        realWorldUseCase: 'Separate calendar reminders from low-battery or obstacle hazard warnings.',
        spokenScript:
          'Lesson 1.3: Reminder versus Warning. Feel the unhurried spacing between the taps and ending chime.',
        primaryPattern: sig('REMINDER'),
        contrastPattern: sig('DANGER'),
        contrastExplanation:
          'Warning compresses beats closely at stronger amplitude; Reminder takes unhurried pauses.',
        questionPrompt: 'Which meaning matches this spaced pulse cadence?',
        choices: [
          {
            label: 'Calendar Reminder — spaced calm chime',
            isCorrect: true,
            feedback: 'Exact! The unhurried pauses and mellow end tone represent a Reminder.',
          },
          {
            label: 'Caution Warning — tight rapid staccato',
            isCorrect: false,
            feedback: 'Warning pulses strike faster with almost no breathing room between bursts.',
          },
          {
            label: 'Incoming Call — repeating twin rings',
            isCorrect: false,
            feedback: 'Incoming Call repeats paired rings separated by a long ring pause.',
          },
        ],
      },
    ],
  },
  {
    id: 'level-2',
    levelNumber: 2,
    title: 'Navigation Directions',
    shortTitle: 'Directions',
    description:
      'Master directional orientation using asymmetric pulse mirrors so left, right, straight, and lane nudges never feel identical.',
    skillGoal: 'Confidently recognize every directional navigation signal purely by touch.',
    iconName: 'explore',
    lessons: [
      {
        lessonId: 'l2_left_turn',
        levelId: 'level-2',
        order: 1,
        title: 'Turn Left (Short-Short-Long)',
        summary: 'Two brisk lead taps pushing into a decisive long turn hold.',
        conceptExplanation:
          'Turn Left uses the rhythm dot-dot-DASH (130-130-360 ms). Think of two quick stepping stones leading into the final turn.',
        feelingHint: 'Starts light and quick, lands heavy at the END (like reading toward left-to-right finish).',
        realWorldUseCase: 'Turn left at upcoming intersections or crosswalks.',
        spokenScript:
          'Lesson 2.1: Turn Left. Feel two crisp short taps leading into one strong long pulse.',
        primaryPattern: sig('LEFT'),
        contrastPattern: sig('RIGHT'),
        contrastExplanation:
          'Right Turn flips the exact mirror: one strong long pulse FIRST, then two short taps trailing off.',
        questionPrompt: 'Feel where the long anchor lands. What direction was signaled?',
        choices: [
          {
            label: 'Turn Left (Short · Short · Long)',
            isCorrect: true,
            feedback: 'Correct! Two short taps leading to the long finish always means Left.',
          },
          {
            label: 'Turn Right (Long · Short · Short)',
            isCorrect: false,
            feedback: 'Right starts with the long pulse first, then tapers with two short taps.',
          },
          {
            label: 'Continue Straight (Medium · Medium · Long)',
            isCorrect: false,
            feedback: 'Straight uses heavier steady medium strides rather than crisp short lead taps.',
          },
        ],
      },
      {
        lessonId: 'l2_right_turn',
        levelId: 'level-2',
        order: 2,
        title: 'Turn Right (Long-Short-Short)',
        summary: 'Mirrored Turn Right opens strong and trails with two crisp taps.',
        conceptExplanation:
          'Turn Right reverses Turn Left cleanly: DASH-dot-dot (360-130-130 ms). Your hand feels the strong anchor immediately at the start.',
        feelingHint: 'Strong immediate punch FIRST, followed by two crisp release taps.',
        realWorldUseCase: 'Turn right at corners, exits, or station platforms.',
        spokenScript:
          'Lesson 2.2: Turn Right. Feel one strong long pulse first, followed by two crisp short taps.',
        primaryPattern: sig('RIGHT'),
        contrastPattern: sig('LEFT'),
        contrastExplanation:
          'Comparing Left and Right back-to-back locks in the Long-first vs Long-last asymmetry.',
        questionPrompt: 'Identify the direction from its pulse mirror shape:',
        choices: [
          {
            label: 'Turn Right (Long · Short · Short)',
            isCorrect: true,
            feedback: 'Spot on! Leading with the long anchor always indicates Right.',
          },
          {
            label: 'Turn Left (Short · Short · Long)',
            isCorrect: false,
            feedback: 'Remember: Left saves its long anchor for the final pulse.',
          },
          {
            label: 'Turn Around (Long · Medium · Medium)',
            isCorrect: false,
            feedback: 'Turn Around trails with longer, steady 220 ms medium pulls rather than short ticks.',
          },
        ],
      },
      {
        lessonId: 'l2_straight_vs_uturn',
        levelId: 'level-2',
        order: 3,
        title: 'Continue Straight vs Turn Around',
        summary: 'Feel steady forward walking strides versus reverse pull-back beats.',
        conceptExplanation:
          'Continue Straight marches forward (220-220-360 ms). Turn Around pulls backward first with a long anchor into two medium steps (360-220-220 ms).',
        feelingHint: 'Straight marches into a forward hold; Turn Around pulls back first.',
        realWorldUseCase: 'Keep heading straight along multi-block roads or reverse when wrong way.',
        spokenScript:
          'Lesson 2.3: Continue Straight versus Turn Around. Two steady strides forward then a hold.',
        primaryPattern: sig('STRAIGHT'),
        contrastPattern: sig('TURN_AROUND'),
        contrastExplanation:
          'Turn Around reverses Straight just like Right flips Left, but with noticeably heavier 220 ms strides.',
        questionPrompt: 'Notice the steady forward cadence. Which instruction played?',
        choices: [
          {
            label: 'Continue Straight Ahead',
            isCorrect: true,
            feedback: 'Correct! Two steady walking strides leading into a forward hold.',
          },
          {
            label: 'Make a U-Turn / Turn Around',
            isCorrect: false,
            feedback: 'Turn Around pulls backward with the long pulse at the very beginning.',
          },
          {
            label: 'Keep Left',
            isCorrect: false,
            feedback: 'Keep Left climbs gently in soft staircase steps without heavy holds.',
          },
        ],
      },
      {
        lessonId: 'l2_lane_nudges',
        levelId: 'level-2',
        order: 4,
        title: 'Gentle Lane Nudges (Keep Left & Keep Right)',
        summary: 'Subtle staircase pulses steer lane or sidewalk position softly.',
        conceptExplanation:
          'Not every curve is a 90-degree turn. Keep Left climbs gently (110 -> 165 -> 260 ms) while Keep Right steps softly down (260 -> 165 -> 110 ms) at lower intensity.',
        feelingHint: 'Feels lighter than sharp turns — a rising staircase (Keep Left) vs falling stairs (Keep Right).',
        realWorldUseCase: 'Slight fork in footpath, multi-lane exit positioning, or sidewalk drift.',
        spokenScript:
          'Lesson 2.4: Keep Left climbs smoothly from light to fuller pulse like three upward steps.',
        primaryPattern: sig('KEEP_LEFT'),
        contrastPattern: sig('KEEP_RIGHT'),
        contrastExplanation:
          'Keep Right reverses the gentle staircase downward so you never confuse soft curves with sharp turns.',
        questionPrompt: 'Feel the soft rising staircase. What lane guidance did you receive?',
        choices: [
          {
            label: 'Keep Left (gentle rising staircase)',
            isCorrect: true,
            feedback: 'Yes! Rising gentle steps signal staying toward the left path.',
          },
          {
            label: 'Keep Right (gentle falling staircase)',
            isCorrect: false,
            feedback: 'Keep Right steps downward from fuller pulse to lighter trailing tap.',
          },
          {
            label: 'Turn Left (sharp turns)',
            isCorrect: false,
            feedback: 'Sharp Turn Left has equal double clicks and a much stronger 360 ms anchor.',
          },
        ],
      },
    ],
  },
  {
    id: 'level-3',
    levelNumber: 3,
    title: 'Distance, Timing & Urgency',
    shortTitle: 'Timing',
    description:
      'Learn how timing modifiers separate urgent "act right now" prompts from 200 m heads-up alerts and far highway cues.',
    skillGoal: 'Prevent acting too early on upcoming maneuvers or too late on immediate turns.',
    iconName: 'speed',
    lessons: [
      {
        lessonId: 'l3_immediate_vs_upcoming',
        levelId: 'level-3',
        order: 1,
        title: 'Immediate Timing (Now) vs Upcoming (200 m)',
        summary: 'Distinguish urgent double-tick locks ("now") from balanced heads-up taps.',
        conceptExplanation:
          'Timing separates preparation from execution. Immediate cues fire two super-tight 75 ms ticks into an intense 210 ms lock. Upcoming uses two calm 145 ms taps with relaxed spacing.',
        feelingHint: 'Immediate snaps rapidly ("right here!"); Upcoming knocks steadily ("coming soon").',
        realWorldUseCase: 'Know immediately whether a turn is 200 m down the block or directly underfoot.',
        spokenScript:
          'Lesson 3.1: Immediate Timing versus Upcoming. Feel the rapid urgent double-tick lock.',
        primaryPattern: sig('IMMEDIATE'),
        contrastPattern: sig('UPCOMING'),
        contrastExplanation:
          'Upcoming feels relaxed and evenly paced; Immediate feels crisp, snappy, and urgent.',
        questionPrompt: 'Judge the speed and snap of this modifier. When should you act?',
        choices: [
          {
            label: 'Immediate Timing — Act Right Now',
            isCorrect: true,
            feedback: 'Correct! Rapid tight ticks + high punch mean execute right now.',
          },
          {
            label: 'Upcoming Heads-Up (100–500 m)',
            isCorrect: false,
            feedback: 'Upcoming plays two medium calm beats instead of rapid high-energy ticks.',
          },
          {
            label: 'Far Distance Echo (1 km+)',
            isCorrect: false,
            feedback: 'Far Distance is a single soft sustained hum rather than rapid ticks.',
          },
        ],
      },
      {
        lessonId: 'l3_far_distance',
        levelId: 'level-3',
        order: 2,
        title: 'Far Distance Echo (1 km+)',
        summary: 'Recognize a calm single long whisper meaning plenty of time remains.',
        conceptExplanation:
          'When navigation says "Continue straight for 1 kilometer", you shouldn’t feel alarmed. Distance Far uses one low-intensity, smooth 430 ms sustain.',
        feelingHint: 'One calm distant hum — low vibration strength, smooth, zero staccato.',
        realWorldUseCase: 'Long straight stretches, highway miles, or distant next steps.',
        spokenScript:
          'Lesson 3.2: Far Distance Echo. Notice the single soft sustained vibration with low intensity.',
        primaryPattern: sig('DISTANCE_FAR'),
        contrastPattern: sig('UPCOMING'),
        contrastExplanation:
          'Unlike Upcoming’s twin knocks, Far Distance carries no knock boundaries — just one calm hum.',
        questionPrompt: 'Feel the single calm hum. What distance band does it communicate?',
        choices: [
          {
            label: 'Far Distance (1 km or more ahead)',
            isCorrect: true,
            feedback: 'Right! A single gentle long hum indicates a far-ahead target.',
          },
          {
            label: 'Immediate Action (Under 50 m / Now)',
            isCorrect: false,
            feedback: 'Immediate cues use rapid crisp ticks so you never confuse calm stretches with urgent turns.',
          },
          {
            label: 'Hazard Warning',
            isCorrect: false,
            feedback: 'Hazard warnings pulse repeatedly with strong bursts rather than fading calmly.',
          },
        ],
      },
      {
        lessonId: 'l3_caution_vs_stop',
        levelId: 'level-3',
        order: 3,
        title: 'Hazard Caution vs Full Stop',
        summary: 'Contrast multi-burst warning alerts from maximum-firmness Stop commands.',
        conceptExplanation:
          'Warning/Danger delivers repeated urgent staccato pulses (notice something unsafe). Stop escalates with heavy blocks into a dense 420 ms finish (halt movement).',
        feelingHint: 'Warning chatters urgently; Stop slams firmly and holds.',
        realWorldUseCase: 'Crosswalk danger, red lights, or sudden route obstructions.',
        spokenScript:
          'Lesson 3.3: Stop versus Hazard Caution. Expect heavy double beats locking into a solid stop hold.',
        primaryPattern: sig('STOP'),
        contrastPattern: sig('DANGER'),
        contrastExplanation:
          'Danger repeats brisk alerting bursts, while Stop locks movement down with maximum hold intensity.',
        questionPrompt: 'Which safety action matches this forceful triple block?',
        choices: [
          {
            label: 'Stop Immediately',
            isCorrect: true,
            feedback: 'Confirmed! Dense double punches into a 420 ms hold mean full Stop.',
          },
          {
            label: 'Caution / System Alert',
            isCorrect: false,
            feedback: 'Caution alerts buzz rapidly without locking into a heavy ending anchor.',
          },
          {
            label: 'Navigation Ended',
            isCorrect: false,
            feedback: 'Navigation Ended tapers gently downward from medium to soft tap.',
          },
        ],
      },
    ],
  },
  {
    id: 'level-4',
    levelNumber: 4,
    title: 'Notifications & Navigation States',
    shortTitle: 'Alerts',
    description:
      'Recognize incoming calls, urgent missed calls or OTPs, everyday messages, emergencies, arrival, and rerouting purely by touch.',
    skillGoal: 'Filter real-world smartphone activity silently without unlocking your screen.',
    iconName: 'notifications-active',
    lessons: [
      {
        lessonId: 'l4_call_vs_reminder',
        levelId: 'level-4',
        order: 1,
        title: 'Incoming Call Ring vs Reminder',
        summary: 'Identify telephone ring cadences separated by silent ring pauses.',
        conceptExplanation:
          'Incoming Call mimics classic paired double rings (twin beats, silent 260 ms gap, twin beats again) so it immediately feels like an active ring — never confused with a missed call or text.',
        feelingHint: 'Feels unmistakably like "ring-ring ... ring-ring".',
        realWorldUseCase: 'Answer or silence phone/WhatsApp calls instantly without checking screen.',
        spokenScript:
          'Lesson 4.1: Incoming Call. Notice the paired double rings separated by a clear ring break.',
        primaryPattern: sig('CALL'),
        contrastPattern: sig('REMINDER'),
        contrastExplanation:
          'Reminder plays gently once and holds smoothly, whereas Incoming Call repeats brisk ring pairs.',
        questionPrompt: 'Feel the rhythmic pairs. Which smartphone event arrived?',
        choices: [
          {
            label: 'Active Incoming Call',
            isCorrect: true,
            feedback: 'Yes! Paired twin rings signal a live incoming call.',
          },
          {
            label: 'Calendar Reminder',
            isCorrect: false,
            feedback: 'Reminders end with a single calm warm chime instead of double rings.',
          },
          {
            label: 'Turn Left Navigation',
            isCorrect: false,
            feedback: 'Turn Left contains only one trio ending in a long 360 ms turn hold.',
          },
        ],
      },
      {
        lessonId: 'l4_important_vs_message',
        levelId: 'level-4',
        order: 2,
        title: 'Important Message vs Standard Chat',
        summary: 'Distinguish urgent codes/missed calls from casual WhatsApp/SMS chats.',
        conceptExplanation:
          'Regular messages start softly ("knock ... hold"). Important Messages prepend two sharp double-knock attention taps before the message body — alerting you cleanly to OTPs, missed calls, or urgent texts.',
        feelingHint: 'Important Message knocks twice fast before its message hold; casual chat skips the double knock.',
        realWorldUseCase: 'Prioritize bank OTPs or missed call notifications over group chats.',
        spokenScript:
          'Lesson 4.2: Important Message versus Message. Listen for the crisp double attention knock up front.',
        primaryPattern: sig('IMPORTANT_MESSAGE'),
        contrastPattern: sig('MESSAGE'),
        contrastExplanation:
          'Play standard Message right next to it — notice how removing the opening double knock softens urgency.',
        questionPrompt: 'Did you feel an urgent alert prefix or a standard chat message?',
        choices: [
          {
            label: 'Important Message (Missed Call / Urgent / OTP)',
            isCorrect: true,
            feedback: 'Correct! Those crisp twin attention taps tell you not to ignore this message.',
          },
          {
            label: 'Standard Chat / SMS Message',
            isCorrect: false,
            feedback: 'Standard Message begins directly with a soft tap-and-hold without the urgent double knock.',
          },
          {
            label: 'Rerouting Navigation',
            isCorrect: false,
            feedback: 'Rerouting pulses evenly like an alternating wave rather than front-loaded knocks.',
          },
        ],
      },
      {
        lessonId: 'l4_arrival_rerouting',
        levelId: 'level-4',
        order: 3,
        title: 'Destination Arrival vs Rerouting vs Ended',
        summary: 'Know when you arrived, when GPS is recalculating, or when navigation closed.',
        conceptExplanation:
          'Arrival pairs a warm greeting hold with two upbeat arrival pings. Rerouting wobbles in an alternating wave. Nav Cancelled steps softly downward like shutting a book.',
        feelingHint: 'Arrival finishes joyfully with quick pings; Rerouting waves middle-out; Cancelled fades down.',
        realWorldUseCase: 'Confirm arrival at destinations or recognize when Maps drops your route.',
        spokenScript:
          'Lesson 4.3: Destination Arrival. Notice the warm hold followed by two crisp proximity pings.',
        primaryPattern: sig('ARRIVAL'),
        contrastPattern: sig('REROUTING'),
        contrastExplanation:
          'Rerouting oscillates evenly in the center with wider pauses instead of double celebration pings.',
        questionPrompt: 'Feel the ending pings. Which navigation status occurred?',
        choices: [
          {
            label: 'Destination Reached (Arrival)',
            isCorrect: true,
            feedback: 'Great recognition! The warm lift plus twin end pings announce Arrival.',
          },
          {
            label: 'Route Recalculating (Rerouting)',
            isCorrect: false,
            feedback: 'Rerouting shifts smoothly between short-medium-short waves without crisp arrival pings.',
          },
          {
            label: 'Navigation Ended / Cancelled',
            isCorrect: false,
            feedback: 'Navigation Ended decays cleanly from strong down to tiny whisper without trailing pings.',
          },
        ],
      },
      {
        lessonId: 'l4_emergency',
        levelId: 'level-4',
        order: 4,
        title: 'Critical Emergency SOS Broadcast',
        summary: 'Recognize the unmistakable SOS rhythm reserved for critical safety alerts.',
        conceptExplanation:
          'Reserved exclusively for cell broadcasts, weather threats, or critical SOS triggers — Emergency uses true tactical SOS phrasing (short-short-short · long-long · short-short-short) and preempts Quiet Hours if enabled.',
        feelingHint: 'Unmistakable high-power triple short · double long · triple short SOS cadence.',
        realWorldUseCase: 'Severe weather warnings, critical alerts, or emergency overrides.',
        spokenScript:
          'Lesson 4.4: Critical Emergency Broadcast. Standard SOS pattern overriding routine alerts.',
        primaryPattern: sig('EMERGENCY'),
        contrastPattern: sig('DANGER'),
        contrastExplanation:
          'Regular Danger/App Alerts stay short and brief; Emergency executes a full multi-group SOS cadence.',
        questionPrompt: 'Which priority tier carries this full multi-group SOS cadence?',
        choices: [
          {
            label: 'Critical Emergency Broadcast',
            isCorrect: true,
            feedback: 'Correct! Full SOS cadence overrides lower-priority notifications safely.',
          },
          {
            label: 'General Caution Alert',
            isCorrect: false,
            feedback: 'General Danger alerts finish in three rapid pulses rather than full SOS groups.',
          },
          {
            label: 'Upcoming Navigation Cue',
            isCorrect: false,
            feedback: 'Upcoming cues are mild balanced double taps.',
          },
        ],
      },
    ],
  },
  {
    id: 'level-5',
    levelNumber: 5,
    title: 'Compound & Real-World Fluency',
    shortTitle: 'Mastery',
    description:
      'Combine direction plus distance timing slots cleanly just like real Maps + Android notification sequences.',
    skillGoal: 'Decode two-part tactical phrases effortlessly at full real-world speed.',
    iconName: 'psychology',
    lessons: [
      {
        lessonId: 'l5_left_upcoming_vs_now',
        levelId: 'level-5',
        order: 1,
        title: 'Two-Slot Navigation: Left + Upcoming vs Left + Now',
        summary: 'Hear how a structural pause binds a Direction slot with a Timing modifier.',
        conceptExplanation:
          'First you feel the direction (`LEFT`: short-short-long), then a clear 210 ms slot boundary pause, then the distance timing modifier (`UPCOMING` calm taps vs `IMMEDIATE` rapid snap).',
        feelingHint: 'Direction [PAUSE] Timing -> never confuse "Turn left in 200 m" with "Turn left right now".',
        realWorldUseCase: 'Walk confidently with Maps delivering timed two-part turn cues.',
        spokenScript:
          'Lesson 5.1: Compound Turn Left Upcoming. Direction Left, clear boundary pause, then calm Upcoming double tap.',
        primaryPattern: composeNavigationSignal({
          action: 'LEFT',
          timingBand: 'upcoming',
          distanceLabel: '200 m',
        }),
        contrastPattern: composeNavigationSignal({
          action: 'LEFT',
          timingBand: 'immediate',
          distanceLabel: 'now',
        }),
        contrastExplanation:
          'Compare both slots directly: same opening LEFT contour, completely different closing urgency!',
        questionPrompt: 'Decode both tactile slots together. What complete command played?',
        choices: [
          {
            label: 'Turn Left — Upcoming (200 m ahead)',
            isCorrect: true,
            feedback: 'Mastery! You decoded both the Left opening contour and Upcoming calm closer.',
          },
          {
            label: 'Turn Left — Act Right Now (Immediate)',
            isCorrect: false,
            feedback: 'Right Now closes with super-fast high-intensity ticks after the pause.',
          },
          {
            label: 'Turn Right — Upcoming (200 m ahead)',
            isCorrect: false,
            feedback: 'Turn Right would open with the long anchor BEFORE its two short taps.',
          },
        ],
      },
      {
        lessonId: 'l5_right_far_vs_keep',
        levelId: 'level-5',
        order: 2,
        title: 'Highway Exit: Turn Right Far Ahead vs Keep Right',
        summary: 'Distinguish two-part distant turns from single-slot gentle lane steers.',
        conceptExplanation:
          'Turn Right Far Ahead combines the assertive Turn Right contour, a boundary gap, and a soft 430 ms far hum. Keep Right skips two-slot breaks and flows softly down in one lightweight step.',
        feelingHint: 'Two-slot phrase with trailing calm hum vs brief gentle single-part curve.',
        realWorldUseCase: 'Prepare early on long routes without overreacting to slight bends.',
        spokenScript:
          'Lesson 5.2: Turn Right Far Ahead. Turn Right contour, pause, then single gentle distant hum.',
        primaryPattern: composeNavigationSignal({
          action: 'RIGHT',
          timingBand: 'far',
          distanceLabel: '1 km',
        }),
        contrastPattern: sig('KEEP_RIGHT'),
        contrastExplanation:
          'Notice how Keep Right feels light and unified, while Turn Right (1 km) has two distinct phrase halves.',
        questionPrompt: 'Listen for the slot pause and calm trailing sustain:',
        choices: [
          {
            label: 'Turn Right — Far Distance (1 km ahead)',
            isCorrect: true,
            feedback: 'Excellent! Strong Right opener plus soft trailing sustain = Right Far Ahead.',
          },
          {
            label: 'Keep Right (mild lane nudge)',
            isCorrect: false,
            feedback: 'Keep Right is a shorter lightweight 3-step taper without a two-slot boundary.',
          },
          {
            label: 'Stop Immediately',
            isCorrect: false,
            feedback: 'Stop ends tightly with maximal force rather than a gentle far hum.',
          },
        ],
      },
      {
        lessonId: 'l5_straight_immediate',
        levelId: 'level-5',
        order: 3,
        title: 'Active Intersection Mastery: Straight Now vs Ended',
        summary: 'Separate urgent crossing go-ahead from end-of-trip release.',
        conceptExplanation:
          'Continue Straight Now delivers assertive walking strides followed after a boundary pause by the rapid Immediate snap. Contrast that against Navigation Ended’s gentle step-down release.',
        feelingHint: 'High-confidence forward movement + snappy confirmation vs winding-down release.',
        realWorldUseCase: 'Confirm straight intersection crossings cleanly amid busy notifications.',
        spokenScript:
          'Lesson 5.3: Continue Straight Now. Steady forward strides, boundary pause, then crisp immediate lock.',
        primaryPattern: composeNavigationSignal({
          action: 'STRAIGHT',
          timingBand: 'immediate',
          distanceLabel: 'now',
        }),
        contrastPattern: sig('NAV_CANCELLED'),
        contrastExplanation:
          'Navigation Ended steps downward smoothly in one short fading phrase with zero urgent close.',
        questionPrompt: 'Identify this two-slot forward execution command:',
        choices: [
          {
            label: 'Continue Straight — Right Now',
            isCorrect: true,
            feedback: 'Level 5 mastered! Forward walking cadence + fast Immediate closer.',
          },
          {
            label: 'Navigation Ended / Route Cancelled',
            isCorrect: false,
            feedback: 'Navigation Ended fades calmly down instead of energizing into an Immediate snap.',
          },
          {
            label: 'Make a U-Turn Soon',
            isCorrect: false,
            feedback: 'U-Turn opens with a long pull-back pulse first instead of steady walking strides.',
          },
        ],
      },
    ],
  },
];

export function getCurriculumLevelById(levelId: string): CurriculumLevel | undefined {
  return HAPTIC_CURRICULUM_LEVELS.find((lvl) => lvl.id === levelId);
}

export function computeLevelProgressSummary(
  level: CurriculumLevel,
  progressRecords: LessonProgressRecord[]
): LevelProgressSummary {
  const byId = new Map(progressRecords.map((r) => [r.lessonId, r]));
  let completedLessons = 0;
  let inProgressLessons = 0;

  for (const lesson of level.lessons) {
    const rec = byId.get(lesson.lessonId);
    if (rec?.status === 'completed') {
      completedLessons += 1;
    } else if (rec?.status === 'in_progress') {
      inProgressLessons += 1;
    }
  }

  const totalLessons = level.lessons.length;
  const percentComplete =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  let status: LevelProgressSummary['status'] = 'not_started';
  if (completedLessons === totalLessons && totalLessons > 0) {
    status = 'completed';
  } else if (completedLessons > 0 || inProgressLessons > 0) {
    status = 'in_progress';
  }

  return {
    levelId: level.id,
    completedLessons,
    inProgressLessons,
    totalLessons,
    percentComplete,
    status,
  };
}

export function computeCurriculumOverview(
  progressRecords: LessonProgressRecord[]
): CurriculumOverview {
  const byId = new Map(progressRecords.map((r) => [r.lessonId, r]));
  const byLevel = {} as Record<CurriculumLevelId, LevelProgressSummary>;

  let totalLessons = 0;
  let completedLessons = 0;
  let recommendedLevelId: CurriculumLevelId = 'level-1';
  let recommendedLessonId = HAPTIC_CURRICULUM_LEVELS[0].lessons[0].lessonId;
  let foundIncomplete = false;

  for (const level of HAPTIC_CURRICULUM_LEVELS) {
    const summary = computeLevelProgressSummary(level, progressRecords);
    byLevel[level.id] = summary;
    totalLessons += summary.totalLessons;
    completedLessons += summary.completedLessons;

    if (!foundIncomplete) {
      const nextLesson = level.lessons.find((l) => byId.get(l.lessonId)?.status !== 'completed');
      if (nextLesson) {
        recommendedLevelId = level.id;
        recommendedLessonId = nextLesson.lessonId;
        foundIncomplete = true;
      }
    }
  }

  const percentComplete =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    totalLessons,
    completedLessons,
    percentComplete,
    recommendedLevelId,
    recommendedLessonId,
    byLevel,
  };
}
