/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { CycleRing } from '../../components/CycleRing';
import { BotanicalIllustration } from '../../components/Illustrations';
import { RoseSlider } from '../../components/RoseSlider';
import { RoseSwitch } from '../../components/RoseSwitch';
import { TopBar } from '../../components/TopBar';
import { ToastBanner } from '../../components/ToastBanner';
import HomeScreen from '../../app/(tabs)/index';
import CalendarScreen from '../../app/(tabs)/calendar';
import ReliefScreen from '../../app/(tabs)/relief';
import MoodScreen from '../../app/(tabs)/mood';
import NutritionScreen from '../../app/(tabs)/nutrition';
import ConsentScreen from '../../app/consent';
import OnboardingScreen from '../../app/onboarding';
import RecoveryScreen from '../../app/recovery';
import PrivacySettingsScreen from '../../app/privacy';
import RightsAndGrievancesScreen from '../../app/rights-grievances';
import SettingsScreen from '../../app/settings';
import { useFlowlyStore } from '../store';
import { CURRENT_POLICY_VERSION } from '../storage';
import { todayCalendarDate } from '../prediction';

jest.mock('react-native', () => {
  const ReactLib = require('react');
  const makeHost = (name: string) =>
    ReactLib.forwardRef(({ children, style, ...rest }: any, ref: any) =>
      ReactLib.createElement(
        name,
        {
          ...rest,
          ref,
          style: typeof style === 'function' ? style({ pressed: false, focused: false }) : style,
        },
        typeof children === 'function' ? children({ pressed: false, focused: false }) : children
      )
    );

  const View = makeHost('View');
  const Text = makeHost('Text');
  const Pressable = makeHost('Pressable');
  const ScrollView = makeHost('ScrollView');
  const TextInput = makeHost('TextInput');
  const KeyboardAvoidingView = makeHost('KeyboardAvoidingView');
  const Switch = makeHost('Switch');
  const Modal = ({ visible, children, ...rest }: any) =>
    visible ? ReactLib.createElement('Modal', { visible, ...rest }, children) : null;

  return {
    View,
    Text,
    Pressable,
    ScrollView,
    TextInput,
    KeyboardAvoidingView,
    Switch,
    Modal,
    Platform: {
      OS: 'android',
      select: (map: Record<string, unknown>) => map.android ?? map.default,
    },
    PixelRatio: {
      getFontScale: () => 1,
    },
    StyleSheet: {
      create: <T,>(styles: T) => styles,
      flatten: (s: unknown) => (Array.isArray(s) ? Object.assign({}, ...s.filter(Boolean)) : s || {}),
      absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    AccessibilityInfo: {
      announceForAccessibility: jest.fn(),
      setAccessibilityFocus: jest.fn(),
    },
    Linking: {
      openURL: jest.fn(() => Promise.resolve()),
      openSettings: jest.fn(() => Promise.resolve()),
    },
    findNodeHandle: jest.fn(() => 1),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  return {
    SafeAreaView: ({ children, ...rest }: any) => ReactLib.createElement('SafeAreaView', rest, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@expo/vector-icons', () => {
  const ReactLib = require('react');
  return {
    MaterialIcons: (props: any) => ReactLib.createElement('MaterialIcons', props),
  };
});

jest.mock('react-native-svg', () => {
  const ReactLib = require('react');
  const mk = (tag: string) => (props: any) => ReactLib.createElement(tag, props, props.children);
  return {
    __esModule: true,
    default: mk('Svg'),
    Circle: mk('Circle'),
    Ellipse: mk('Ellipse'),
    Line: mk('Line'),
    Path: mk('Path'),
    Rect: mk('Rect'),
  };
});

jest.mock('react-native-reanimated', () => {
  const ReactLib = require('react');
  return {
    __esModule: true,
    default: {
      View: (props: any) => ReactLib.createElement('AnimatedView', props, props.children),
    },
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useReducedMotion: () => true,
    useSharedValue: (v: unknown) => ({ value: v }),
    withRepeat: (v: unknown) => v,
    withSequence: (v: unknown) => v,
    withTiming: (v: unknown) => v,
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  Redirect: ({ href }: { href: string }) => {
    const ReactLib = require('react');
    return ReactLib.createElement('Redirect', { href });
  },
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));

jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(),
  }),
  useAudioPlayerStatus: () => ({
    playing: false,
    currentTime: 0,
    duration: 12,
    didJustFinish: false,
  }),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  setNotificationChannelAsync: jest.fn(async () => {}),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock('expo-crypto', () => ({
  getRandomValues: (arr: Uint8Array) => {
    for (let i = 0; i < arr.length; i++) arr[i] = (i * 17 + 3) & 255;
    return arr;
  },
}));

jest.mock('expo/virtual/env', () => ({ env: process.env }));
jest.mock('../../../assets/audio/warm-rain-chimes.wav', () => 1);

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Paths: { cache: 'file:///cache' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(async () => {}),
}));

const mockSyncState = { state: 'disabled' as 'disabled' | 'ready', encryptionActive: false };

jest.mock('../syncBridge', () => ({
  syncClient: {
    getStatus: () => ({
      state: mockSyncState.state,
      pendingCount: 0,
      lastSyncAt: null,
      lastError: null,
      encryptionActive: mockSyncState.encryptionActive,
    }),
    subscribe: () => () => {},
    login: jest.fn(),
    setupEncryption: jest.fn(),
    flushSync: jest.fn(async () => ({ synced: true })),
  },
  describeSyncStatus: () => ({
    title: 'Optional encrypted sync',
    detail: 'Disabled',
  }),
}));

type JsonNode = {
  type: string;
  props: Record<string, any>;
  children: (JsonNode | string)[];
};

function collectNodes(node: JsonNode | JsonNode[] | string | null): JsonNode[] {
  if (!node || typeof node === 'string') return [];
  if (Array.isArray(node)) return node.flatMap(collectNodes);
  return [node, ...(node.children || []).flatMap(collectNodes)];
}

function extractText(node: JsonNode | string): string {
  if (typeof node === 'string') return node;
  return (node.children || []).map(extractText).join(' ').trim();
}

function assertTreeAccessible(rootJson: JsonNode | JsonNode[] | null, label: string) {
  const nodes = collectNodes(rootJson);

  for (const n of nodes) {
    // 1. Font scaling must never be disabled
    expect(n.props.allowFontScaling).not.toBe(false);

    // 2. Every interactive Pressable/Switch must have role + non-empty label or text
    if (
      (n.type === 'Pressable' || n.type === 'Switch') &&
      (typeof n.props.onPress === 'function' || typeof n.props.onValueChange === 'function') &&
      n.props.accessible !== false
    ) {
      expect({ screen: label, hasRole: Boolean(n.props.accessibilityRole) }).toEqual({
        screen: label,
        hasRole: true,
      });
      const hasAccessibleLabel = Boolean(
        (n.props.accessibilityLabel && String(n.props.accessibilityLabel).trim().length > 0) ||
          extractText(n).length > 0
      );
      expect({ screen: label, role: n.props.accessibilityRole, hasAccessibleLabel }).toEqual({
        screen: label,
        role: n.props.accessibilityRole,
        hasAccessibleLabel: true,
      });
    }
  }
}

function assertHeadersPresent(rootJson: JsonNode | JsonNode[] | null, expectedHeaders: string[]) {
  const nodes = collectNodes(rootJson);
  const headerTexts = nodes
    .filter((n) => n.props.accessibilityRole === 'header')
    .map((n) => extractText(n));
  expect(headerTexts.length).toBeGreaterThan(0);
  for (const text of expectedHeaders) {
    expect(headerTexts).toContain(text);
  }
}

function assertBackgroundHiddenState(rootJson: JsonNode | JsonNode[] | null, hidden: boolean) {
  const nodes = collectNodes(rootJson);
  const found = nodes.some(
    (n) =>
      n.props.accessibilityElementsHidden === hidden &&
      n.props.importantForAccessibility === (hidden ? 'no-hide-descendants' : 'auto')
  );
  expect(found).toBe(true);
}

describe('Accessibility semantics audit across Flowly components and screens', () => {
  beforeEach(() => {
    const today = todayCalendarDate();
    useFlowlyStore.setState({
      hydrated: true,
      recoveryError: null,
      hasCompletedOnboarding: true,
      showFertileWindow: false,
      consent: {
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: false,
        policyVersion: CURRENT_POLICY_VERSION,
        updatedAt: '2026-12-15T00:00:00.000Z',
      },
      periods: [{ id: 'p-1', startDate: today }],
      dailyLogs: {
        [today]: {
          date: today,
          flow: 'Light',
          symptoms: ['Cramps'],
          mood: 'Calm',
          painLevel: 4,
          notes: '',
        },
      },
    });
  });

  it('exposes single summary accessibilityLabel on CycleRing respecting showFertileWindow and hides inner graphics', async () => {
    const offView = await render(
      <CycleRing
        cycleDay={14}
        cycleLength={28}
        periodLength={5}
        ovulationDay={14}
        phase="ovulation"
        showFertileWindow={false}
      />
    );
    const offNodes = collectNodes(offView.toJSON() as JsonNode);
    const ringRootOff = offNodes[0];
    expect(ringRootOff.props.accessible).toBe(true);
    expect(ringRootOff.props.accessibilityRole).toBe('image');
    expect(ringRootOff.props.accessibilityLabel).toBe('Day 14 of 28, mid-cycle phase');
    expect(
      offNodes.some((n) => n.props.importantForAccessibility === 'no-hide-descendants')
    ).toBe(true);

    const onView = await render(
      <CycleRing
        cycleDay={14}
        cycleLength={28}
        periodLength={5}
        ovulationDay={14}
        phase="ovulation"
        showFertileWindow={true}
      />
    );
    const onRoot = collectNodes(onView.toJSON() as JsonNode)[0];
    expect(onRoot.props.accessibilityLabel).toBe('Day 14 of 28, est. ovulation window');
  });

  it('hides decorative BotanicalIllustration from screen readers', async () => {
    const tree = await render(<BotanicalIllustration kind="welcome" />);
    const root = collectNodes(tree.toJSON() as JsonNode)[0];
    expect(root.props.accessible).toBe(false);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('provides single-pointer decrement/increment buttons alongside RoseSlider and exposes RoseSwitch role/state', async () => {
    const onChange = jest.fn();
    const slider = await render(<RoseSlider value={5} onChange={onChange} />);
    const sliderNodes = collectNodes(slider.toJSON() as JsonNode);

    const decBtn = sliderNodes.find((n) => n.props.accessibilityLabel === 'Decrease pain level');
    const incBtn = sliderNodes.find((n) => n.props.accessibilityLabel === 'Increase pain level');
    const adjustable = sliderNodes.find((n) => n.props.accessibilityRole === 'adjustable');
    expect(decBtn).toBeDefined();
    expect(incBtn).toBeDefined();
    expect(adjustable).toBeDefined();
    // Ensure tick buttons are NOT trapped inside the adjustable View
    expect(collectNodes(adjustable!).some((n) => n.props.accessibilityRole === 'button')).toBe(false);

    await fireEvent.press(slider.getByLabelText('Increase pain level'));
    expect(onChange).toHaveBeenCalledWith(6);

    const sw = await render(
      <RoseSwitch value={false} onValueChange={jest.fn()} accessibilityLabel="Test toggle" />
    );
    const swNode = collectNodes(sw.toJSON() as JsonNode).find(
      (n) => n.props.accessibilityRole === 'switch'
    );
    expect(swNode?.props.accessibilityState).toEqual({ checked: false });
  });

  it('announces ToastBanner updates via AccessibilityInfo and exposes TopBar header semantics', async () => {
    useFlowlyStore.setState({ toastMessage: 'Saved cleanly' });
    await render(<ToastBanner />);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Saved cleanly');

    const topBar = await render(<TopBar mode="back" title="Privacy" />);
    assertTreeAccessible(topBar.toJSON() as JsonNode, 'TopBar');
    const topNodes = collectNodes(topBar.toJSON() as JsonNode);
    expect(topNodes.some((n) => n.props.accessibilityRole === 'header')).toBe(true);
  });

  it('validates Consent, Onboarding, and Recovery semantics and disabled states', async () => {
    useFlowlyStore.setState({ consent: null });
    const consentView = await render(<ConsentScreen />);
    const consentJson = consentView.toJSON() as JsonNode;
    assertTreeAccessible(consentJson, 'ConsentScreen');
    const continueBtn = consentView.getByLabelText('Continue with selected privacy preferences');
    expect(continueBtn.props.accessibilityState).toEqual({ disabled: true });

    const onboardingView = await render(<OnboardingScreen />);
    assertTreeAccessible(onboardingView.toJSON() as JsonNode, 'OnboardingScreen');

    useFlowlyStore.setState({ recoveryError: { reason: 'corrupt_blob', message: 'Cannot decrypt' } });
    const recoveryView = await render(<RecoveryScreen />);
    assertTreeAccessible(recoveryView.toJSON() as JsonNode, 'RecoveryScreen');
  });

  it('validates Home, Calendar non-color cues, Relief, Mood helpline dialer labels, Nutrition, Privacy, and Settings', async () => {
    const home = await render(<HomeScreen />);
    const homeJson = home.toJSON() as JsonNode;
    assertTreeAccessible(homeJson, 'HomeScreen');
    assertHeadersPresent(homeJson, ['Flowly', 'Today for you', 'Quick log', 'When to see a doctor']);
    expect(collectNodes(homeJson).some((n) => n.props.accessibilityRole === 'progressbar')).toBe(true);

    const cal = await render(<CalendarScreen />);
    const calJson = cal.toJSON() as JsonNode;
    assertTreeAccessible(calJson, 'CalendarScreen');
    assertHeadersPresent(calJson, ['Flowly', 'When to see a doctor']);
    const calText = extractText(calJson);
    expect(calText).toContain('●');
    expect(calText).toContain('◦');

    const relief = await render(<ReliefScreen />);
    const reliefJson = relief.toJSON() as JsonNode;
    assertTreeAccessible(reliefJson, 'ReliefScreen');
    assertHeadersPresent(reliefJson, ['Pain & Cramp Relief', 'How bad is the pain?', 'Recommended for you']);

    const mood = await render(<MoodScreen />);
    const moodJson = mood.toJSON() as JsonNode;
    assertTreeAccessible(moodJson, 'MoodScreen');
    assertHeadersPresent(moodJson, ['How is your heart today?', 'Quick mood check-in']);
    await fireEvent.press(mood.getByLabelText('If you are struggling, view India national mental health helpline numbers'));
    const moodModalJson = mood.toJSON() as JsonNode;
    const moodNodes = collectNodes(moodModalJson);
    for (const num of ['14416', '1-800-891-4416', '112']) {
      const btn = moodNodes.find((n) => String(n.props.accessibilityLabel || '').includes(num));
      expect(btn?.props.accessibilityLabel).toContain('Opens phone dialer');
    }

    const nutrition = await render(<NutritionScreen />);
    const nutritionJson = nutrition.toJSON() as JsonNode;
    assertTreeAccessible(nutritionJson, 'NutritionScreen');
    assertHeadersPresent(nutritionJson, ['Eat more of', 'Go easy on', 'Craving Swaps']);

    const privacy = await render(<PrivacySettingsScreen />);
    const privacyJson = privacy.toJSON() as JsonNode;
    assertTreeAccessible(privacyJson, 'PrivacySettingsScreen');
    assertHeadersPresent(privacyJson, ['Privacy & Consent', 'Encrypted on your device', 'Manage permissions']);

    const settings = await render(<SettingsScreen />);
    const settingsJson = settings.toJSON() as JsonNode;
    assertTreeAccessible(settingsJson, 'SettingsScreen');
    assertHeadersPresent(settingsJson, ['Reminders & Settings', 'Your data controls']);

    const rights = await render(<RightsAndGrievancesScreen />);
    const rightsJson = rights.toJSON() as JsonNode;
    assertTreeAccessible(rightsJson, 'RightsAndGrievancesScreen');
    assertHeadersPresent(rightsJson, [
      'Your data rights & grievances',
      'How you control your data in Flowly',
      '5. Raise a privacy request or grievance',
    ]);
  });

  it('isolates background accessibility trees while every modal overlay is open and restores on close', async () => {
    // 1. Onboarding -> RoseCalendarPickerModal
    const onboarding = await render(<OnboardingScreen />);
    assertBackgroundHiddenState(onboarding.toJSON() as JsonNode, false);
    await fireEvent.press(onboarding.getByLabelText(/Choose last period start date/));
    assertBackgroundHiddenState(onboarding.toJSON() as JsonNode, true);
    await fireEvent.press(onboarding.getByLabelText('Close'));
    assertBackgroundHiddenState(onboarding.toJSON() as JsonNode, false);
    await onboarding.unmount();

    // 2. Home -> DayLogBottomSheet
    const home = await render(<HomeScreen />);
    assertBackgroundHiddenState(home.toJSON() as JsonNode, false);
    await fireEvent.press(home.getByLabelText(/Quick log flow/));
    assertBackgroundHiddenState(home.toJSON() as JsonNode, true);
    await fireEvent.press(home.getByLabelText('Done editing day log'));
    assertBackgroundHiddenState(home.toJSON() as JsonNode, false);
    await home.unmount();

    // 3. Calendar -> DayLogBottomSheet
    const cal = await render(<CalendarScreen />);
    assertBackgroundHiddenState(cal.toJSON() as JsonNode, false);
    await fireEvent.press(cal.getByLabelText(/Open log sheet/));
    assertBackgroundHiddenState(cal.toJSON() as JsonNode, true);
    await fireEvent.press(cal.getByLabelText('Done editing day log'));
    assertBackgroundHiddenState(cal.toJSON() as JsonNode, false);
    await cal.unmount();

    // 4. Relief -> BreathingExerciseModal, PracticeDetailModal, Doctor modal
    const relief = await render(<ReliefScreen />);
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, false);
    await fireEvent.press(relief.getByLabelText(/4-7-8/i));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, true);
    await fireEvent.press(relief.getByLabelText('Close breathing exercise'));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, false);

    await fireEvent.press(relief.getByLabelText(/Warm compress|Child's Pose/i));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, true);
    await fireEvent.press(relief.getByLabelText('Close practice details'));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, false);

    await fireEvent.press(relief.getByLabelText('When to see a doctor for period pain'));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, true);
    await fireEvent.press(relief.getByLabelText('Close guidance'));
    assertBackgroundHiddenState(relief.toJSON() as JsonNode, false);
    await relief.unmount();

    // 5. Mood -> Helpline Modal
    const mood = await render(<MoodScreen />);
    assertBackgroundHiddenState(mood.toJSON() as JsonNode, false);
    await fireEvent.press(mood.getByLabelText('If you are struggling, view India national mental health helpline numbers'));
    assertBackgroundHiddenState(mood.toJSON() as JsonNode, true);
    await fireEvent.press(mood.getAllByLabelText('Close helpline dialog').at(-1)!);
    assertBackgroundHiddenState(mood.toJSON() as JsonNode, false);
    await mood.unmount();

    // 6. Recovery -> Confirm Erase Modal
    useFlowlyStore.setState({ recoveryError: { reason: 'corrupt_blob', message: 'Cannot decrypt' } });
    const recovery = await render(<RecoveryScreen />);
    assertBackgroundHiddenState(recovery.toJSON() as JsonNode, false);
    await fireEvent.press(recovery.getByLabelText('Erase unreadable data and start fresh'));
    assertBackgroundHiddenState(recovery.toJSON() as JsonNode, true);
    await fireEvent.press(recovery.getByLabelText('Cancel erase'));
    assertBackgroundHiddenState(recovery.toJSON() as JsonNode, false);
    await recovery.unmount();

    // 7. Settings -> RoseTimePickerModal, Sync modal, Delete modal
    useFlowlyStore.setState({
      recoveryError: null,
      reminderSettings: {
        periodAlertEnabled: false,
        periodDaysBefore: 2,
        dailyLogEnabled: true,
        dailyLogHour: 20,
        dailyLogMinute: 0,
        reliefReminderEnabled: false,
      },
      consent: {
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: true,
        policyVersion: CURRENT_POLICY_VERSION,
        updatedAt: '2026-12-15T00:00:00.000Z',
      },
    });
    const settings = await render(<SettingsScreen />);
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, false);
    await fireEvent.press(settings.getByLabelText(/Change daily reminder time/));
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, true);
    await fireEvent.press(settings.getAllByLabelText('Close time picker').at(-1)!);
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, false);

    await fireEvent.press(settings.getByLabelText('Configure optional encrypted sync'));
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, true);
    await fireEvent.press(settings.getAllByLabelText('Close sync dialog').at(-1)!);
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, false);

    await fireEvent.press(settings.getByLabelText('Delete all cycle data'));
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, true);
    await fireEvent.press(settings.getByLabelText('Cancel delete'));
    assertBackgroundHiddenState(settings.toJSON() as JsonNode, false);
    await settings.unmount();

    // 8. Privacy -> Withdraw Core, Confirm Local Delete, Withdraw Sync, Delete Cloud Account
    mockSyncState.state = 'ready';
    mockSyncState.encryptionActive = true;
    const privacy = await render(<PrivacySettingsScreen />);
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, false);

    await fireEvent.press(privacy.getByLabelText('Toggle consent for local cycle data processing'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, true);
    await fireEvent.press(privacy.getByLabelText('Delete all my local data now'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, true);
    await fireEvent.press(privacy.getByLabelText('Cancel deleting local data'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, false);

    await fireEvent.press(privacy.getByLabelText('Toggle consent for optional encrypted cloud sync'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, true);
    await fireEvent.press(privacy.getByLabelText('Cancel withdrawing sync consent'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, false);

    await fireEvent.press(privacy.getByLabelText('Delete my cloud data now'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, true);
    await fireEvent.press(privacy.getByLabelText('Cancel cloud deletion'));
    assertBackgroundHiddenState(privacy.toJSON() as JsonNode, false);
    await privacy.unmount();
    mockSyncState.state = 'disabled';
    mockSyncState.encryptionActive = false;
  });

  it('disables OS autofill on E2EE passphrase and cloud-deletion confirmation inputs while allowing email and current-password', async () => {
    useFlowlyStore.setState({
      consent: {
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: true,
        policyVersion: CURRENT_POLICY_VERSION,
        updatedAt: '2026-12-15T00:00:00.000Z',
      },
    });
    const settings = await render(<SettingsScreen />);
    await fireEvent.press(settings.getByLabelText('Configure optional encrypted sync'));

    const syncEmailInput = settings.getByLabelText('Sync account email');
    expect(syncEmailInput.props.autoComplete).toBe('email');
    expect(syncEmailInput.props.textContentType).toBe('emailAddress');

    const syncLoginPwInput = settings.getByLabelText('Login password, minimum 12 characters');
    expect(syncLoginPwInput.props.autoComplete).toBe('current-password');
    expect(syncLoginPwInput.props.textContentType).toBe('password');
    expect(syncLoginPwInput.props.secureTextEntry).toBe(true);

    const passphraseInput = settings.getByLabelText('Separate E2EE encryption passphrase, minimum 12 characters');
    expect(passphraseInput.props.autoComplete).toBe('off');
    expect(passphraseInput.props.importantForAutofill).toBe('no');
    expect(passphraseInput.props.textContentType).toBe('none');
    expect(passphraseInput.props.autoCorrect).toBe(false);
    expect(passphraseInput.props.autoCapitalize).toBe('none');
    expect(passphraseInput.props.spellCheck).toBe(false);
    expect(passphraseInput.props.secureTextEntry).toBe(true);
    await fireEvent.press(settings.getByLabelText('Show encryption passphrase'));
    expect(
      settings.getByLabelText('Separate E2EE encryption passphrase, minimum 12 characters').props.secureTextEntry
    ).toBe(false);

    mockSyncState.state = 'ready';
    const privacy = await render(<PrivacySettingsScreen />);
    await fireEvent.press(privacy.getByLabelText('Delete my cloud data now'));

    const delEmail = privacy.getByLabelText('Sync account email');
    expect(delEmail.props.autoComplete).toBe('email');
    expect(delEmail.props.textContentType).toBe('emailAddress');

    const delPw = privacy.getByLabelText('Login password');
    expect(delPw.props.autoComplete).toBe('current-password');
    expect(delPw.props.textContentType).toBe('password');
    expect(delPw.props.secureTextEntry).toBe(true);

    const delConfirm = privacy.getByLabelText('Confirmation, type DELETE in capital letters');
    expect(delConfirm.props.autoComplete).toBe('off');
    expect(delConfirm.props.importantForAutofill).toBe('no');
    expect(delConfirm.props.textContentType).toBe('none');
    expect(delConfirm.props.autoCorrect).toBe(false);
    expect(delConfirm.props.autoCapitalize).toBe('none');
    expect(delConfirm.props.spellCheck).toBe(false);

    mockSyncState.state = 'disabled';
  });
});
