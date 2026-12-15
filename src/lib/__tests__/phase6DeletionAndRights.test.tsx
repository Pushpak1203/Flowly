import fs from 'fs';
import path from 'path';
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { render } from '@testing-library/react-native';
import RightsAndGrievancesScreen from '../../app/rights-grievances';
import {
  GRIEVANCE_MAILTO_SUBJECT,
  LEGAL_PLACEHOLDERS,
  buildGrievanceMailtoUri,
  findUnresolvedPlaceholders,
} from '../../content/placeholders';
import {
  CURRENT_POLICY_VERSION,
  LOCAL_KEY_ALIAS,
  PersistedFlowlyData,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  buildFlowlyExportPayload,
  clearPersistedData,
  exportFlowlyDataAsJson,
  savePersistedData,
} from '../storage';
import { useFlowlyStore } from '../store';
import { syncClient } from '../syncBridge';

const mockAsyncStore = new Map<string, string>();
const mockSecureMap = new Map<string, string>();
const mockFilesWritten: { uri: string; content: string; deleted: boolean }[] = [];
const mockShareCalls: { uri: string }[] = [];
const mockShareFlags = { shouldThrow: false, available: true };

jest.mock('expo/virtual/env', () => ({
  env: process.env,
}));

jest.mock('react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mockReact = require('react');
  const makeHost = (name: string) =>
    ({ children, style, ...rest }: any) =>
      mockReact.createElement(
        name,
        {
          ...rest,
          style: typeof style === 'function' ? style({ pressed: false, focused: false }) : style,
        },
        typeof children === 'function' ? children({ pressed: false, focused: false }) : children
      );

  return {
    View: makeHost('View'),
    Text: makeHost('Text'),
    Pressable: makeHost('Pressable'),
    ScrollView: makeHost('ScrollView'),
    TextInput: makeHost('TextInput'),
    Platform: { OS: 'android', select: (m: Record<string, unknown>) => m.android ?? m.default },
    AccessibilityInfo: {
      announceForAccessibility: jest.fn(),
      isReduceMotionEnabled: jest.fn(async () => false),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Linking: { openURL: jest.fn(async () => undefined) },
    StyleSheet: {
      create: <T,>(styles: T): T => styles,
      flatten: (s: unknown) =>
        Array.isArray(s) ? Object.assign({}, ...s.filter(Boolean)) : (s ?? {}),
      absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    },
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockAsyncStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockAsyncStore.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockAsyncStore.delete(k);
    }),
    getAllKeys: jest.fn(async () => Array.from(mockAsyncStore.keys())),
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockSecureMap.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockSecureMap.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockSecureMap.delete(k);
  }),
}));

jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    name: string;
    private record: { uri: string; content: string; deleted: boolean };
    constructor(dir: string, name: string) {
      this.name = name;
      this.uri = `${dir}/${name}`;
      const existing = mockFilesWritten.find((f) => f.uri === this.uri && !f.deleted);
      if (existing) {
        this.record = existing;
      } else {
        this.record = { uri: this.uri, content: '', deleted: false };
        mockFilesWritten.push(this.record);
      }
    }
    create() {}
    async write(content: string) {
      this.record.content = content;
    }
    delete() {
      this.record.deleted = true;
    }
  }
  class MockDirectory {
    dir: string;
    constructor(dir: string) {
      this.dir = dir;
    }
    list() {
      return mockFilesWritten
        .filter((f) => f.uri.startsWith(`${this.dir}/`) && !f.deleted)
        .map((f) => new MockFile(this.dir, f.uri.slice(this.dir.length + 1)));
    }
  }
  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: { cache: '/private-cache', document: '/private-docs' },
  };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => mockShareFlags.available),
  shareAsync: jest.fn(async (uri: string) => {
    mockShareCalls.push({ uri });
    if (mockShareFlags.shouldThrow) {
      throw new Error('Share sheet canceled');
    }
  }),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined', granted: false })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied', granted: false })),
  scheduleNotificationAsync: jest.fn(async () => 'notif-1'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Warning: 'warning' },
}));

jest.mock('@expo/vector-icons', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mockReact = require('react');
  return {
    MaterialIcons: (props: Record<string, unknown>) =>
      mockReact.createElement('View', props),
  };
});

jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mockReact = require('react');
  return {
    SafeAreaView: (props: Record<string, unknown>) =>
      mockReact.createElement('View', props, props.children as React.ReactNode),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

function collectKeysRecursive(value: unknown, out: string[] = []): string[] {
  if (!value || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    for (const item of value) collectKeysRecursive(item, out);
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out.push(k);
    collectKeysRecursive(v, out);
  }
  return out;
}

describe('Phase 6: deletion, portable export, placeholders, and rights guarantees', () => {
  beforeEach(() => {
    mockAsyncStore.clear();
    mockSecureMap.clear();
    mockFilesWritten.length = 0;
    mockShareCalls.length = 0;
    mockShareFlags.shouldThrow = false;
    mockShareFlags.available = true;
    jest.restoreAllMocks();
  });

  it('local delete removes every AsyncStorage key, SecureStore key, cached export file, and notification schedule', async () => {
    const sample: PersistedFlowlyData = {
      version: 2,
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: true,
        syncAccepted: false,
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
      hasCompletedOnboarding: true,
      defaultCycleLength: 29,
      defaultPeriodLength: 5,
      periods: [{ id: 'p-1', startDate: '2026-12-01', endDate: '2026-12-05' }],
      dailyLogs: {
        '2026-12-01': {
          date: '2026-12-01',
          flow: 'Medium',
          symptoms: ['Cramps'],
          mood: 'Calm',
          painLevel: 5,
          notes: 'Private note',
        },
      },
      reminderSettings: {
        periodAlertEnabled: true,
        periodDaysBefore: 2,
        dailyLogEnabled: true,
        dailyLogHour: 20,
        dailyLogMinute: 0,
        reliefReminderEnabled: false,
      },
      showFertileWindow: false,
      completedSwaps: ['warm-oats'],
    };

    await savePersistedData(sample);
    mockAsyncStore.set(STORAGE_KEY_V1, JSON.stringify({ legacy: true }));
    mockAsyncStore.set('@flowly/extra-cache', 'leftover');
    mockSecureMap.set('flowly_sec_access_token', 'tok-access');
    mockSecureMap.set('flowly_sec_refresh_token', 'tok-refresh');
    mockSecureMap.set('flowly_sec_user_id', 'user-1');
    mockSecureMap.set('flowly_sec_device_id', 'dev-1');
    mockSecureMap.set('flowly_sec_dek_b64', 'dek-secret');
    mockFilesWritten.push({
      uri: '/private-cache/flowly-export-2026-12-15.json',
      content: '{"secret":false}',
      deleted: false,
    });
    mockFilesWritten.push({
      uri: '/private-docs/flowly-export-legacy.json',
      content: '{"legacy":true}',
      deleted: false,
    });

    const asyncBefore = await AsyncStorage.getAllKeys();
    expect(asyncBefore).toContain(STORAGE_KEY_V2);
    expect(asyncBefore).toContain(STORAGE_KEY_V1);
    expect(asyncBefore).toContain('@flowly/extra-cache');
    expect(mockSecureMap.has(LOCAL_KEY_ALIAS)).toBe(true);
    expect(mockSecureMap.has('flowly_sec_access_token')).toBe(true);

    jest.spyOn(syncClient, 'logout').mockImplementation(async () => {
      for (const k of Array.from(mockSecureMap.keys())) {
        if (k.startsWith('flowly_sec_')) mockSecureMap.delete(k);
      }
    });

    await useFlowlyStore.getState().resetAllData();

    const asyncAfter = await AsyncStorage.getAllKeys();
    expect(asyncAfter).toEqual([]);
    expect(Array.from(mockSecureMap.keys())).toEqual([]);
    expect(mockFilesWritten.every((f) => f.deleted)).toBe(true);
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();

    const state = useFlowlyStore.getState();
    expect(state.consent).toBeNull();
    expect(state.hasCompletedOnboarding).toBe(false);
    expect(state.periods).toEqual([]);
    expect(state.dailyLogs).toEqual({});
  });

  it('never silently succeeds when local or cloud delete fails or fails partially', async () => {
    const removeSpy = jest
      .spyOn(AsyncStorage, 'removeItem')
      .mockRejectedValueOnce(new Error('Disk I/O failure'));

    await expect(clearPersistedData()).rejects.toThrow('Disk I/O failure');
    removeSpy.mockRestore();

    useFlowlyStore.setState({
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: true,
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
    });

    jest.spyOn(syncClient, 'getStatus').mockReturnValue({
      state: 'disabled',
      encryptionActive: false,
      emailVerified: false,
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: null,
      userId: null,
    });
    jest
      .spyOn(syncClient, 'login')
      .mockResolvedValue({ mfaRequired: false, emailVerified: true });
    jest
      .spyOn(syncClient, 'deleteCloudAccount')
      .mockRejectedValueOnce(new TypeError('Network request failed'));
    const logoutSpy = jest.spyOn(syncClient, 'logout').mockResolvedValue();

    await expect(
      useFlowlyStore
        .getState()
        .withdrawSyncAndDeleteCloud('u@example.com', 'valid-long-password-123')
    ).rejects.toThrow('Network request failed');
    expect(logoutSpy).toHaveBeenCalled();
    expect(useFlowlyStore.getState().consent?.syncAccepted).toBe(true);

    jest.spyOn(syncClient, 'deleteCloudAccount').mockResolvedValueOnce();
    const updateSpy = jest
      .spyOn(useFlowlyStore.getState(), 'updateConsent')
      .mockRejectedValueOnce(new Error('SecureStore write failure'));

    await expect(
      useFlowlyStore
        .getState()
        .withdrawSyncAndDeleteCloud('u@example.com', 'valid-long-password-123')
    ).rejects.toThrow(/Cloud account was deleted on the server/i);
    updateSpy.mockRestore();
  });

  it('JSON export includes every user store with schema metadata, zero secrets, private cache path, and post-share cleanup', async () => {
    const poisonedInput = {
      version: 2 as const,
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: true,
        updatedAt: '2026-12-15T09:00:00.000Z',
      },
      hasCompletedOnboarding: true,
      defaultCycleLength: 28,
      defaultPeriodLength: 5,
      periods: [{ id: 'p-1', startDate: '2026-12-01', endDate: '2026-12-05' }],
      dailyLogs: {
        '2026-12-01': {
          date: '2026-12-01',
          flow: 'Light' as const,
          symptoms: ['Fatigue'],
          mood: 'Tired' as const,
          painLevel: 3,
          notes: 'Rest day',
        },
      },
      reminderSettings: {
        periodAlertEnabled: false,
        periodDaysBefore: 2 as const,
        dailyLogEnabled: false,
        dailyLogHour: 20,
        dailyLogMinute: 0,
        reliefReminderEnabled: false,
      },
      showFertileWindow: false,
      completedSwaps: ['ginger-tea'],
      passphrase: 'must-never-export-passphrase',
      recoveryKey: 'AAAA-BBBB-CCCC',
      accessToken: 'jwt-secret-token',
      refreshToken: 'refresh-secret-token',
      password: 'login-password-secret',
      dek: 'raw-dek-bytes',
    } as PersistedFlowlyData;

    const payload = buildFlowlyExportPayload(poisonedInput);
    expect(payload.schemaVersion).toBe(2);
    expect(Date.parse(payload.exportedAt)).not.toBeNaN();
    expect(Object.keys(payload.schemaDescription)).toEqual(
      expect.arrayContaining([
        'schemaVersion',
        'exportedAt',
        'data.consent',
        'data.periods',
        'data.dailyLogs',
        'data.reminderSettings',
        'data.completedSwaps',
      ])
    );
    expect(payload.data.periods).toHaveLength(1);
    expect(payload.data.dailyLogs['2026-12-01']?.notes).toBe('Rest day');
    expect(payload.data.completedSwaps).toEqual(['ginger-tea']);

    const allKeys = collectKeysRecursive(payload);
    const secretLikeRx =
      /(passphrase|recovery|password|token|secret|dek|privateKey|credential|pin)/i;
    const leakedKeys = allKeys.filter((k) => secretLikeRx.test(k));
    expect(leakedKeys).toEqual([]);

    const result = await exportFlowlyDataAsJson(poisonedInput);
    expect(result.uri.startsWith('/private-cache/flowly-export-')).toBe(true);
    expect(result.shared).toBe(true);
    expect(result.deletedTempFile).toBe(true);
    expect(mockShareCalls).toHaveLength(1);
    expect(mockFilesWritten.every((f) => f.deleted)).toBe(true);

    mockShareFlags.shouldThrow = true;
    await expect(exportFlowlyDataAsJson(poisonedInput)).rejects.toThrow(
      'Share sheet canceled'
    );
    expect(mockFilesWritten.every((f) => f.deleted)).toBe(true);
  });

  it('keeps placeholders centralized in placeholders.ts with zero hard-coded contact emails or URLs on screens', () => {
    const root = path.resolve(__dirname, '../../..');
    const dirs = [
      path.join(root, 'src/app'),
      path.join(root, 'src/components'),
      path.join(root, 'src/features'),
    ];
    const files: string[] = [];
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '__tests__') continue;
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          files.push(full);
        }
      }
    };
    dirs.forEach(walk);

    const placeholderLiteralRx =
      /\[(?:CONTACT_EMAIL|GRIEVANCE_OFFICER_NAME_AND_EMAIL|PUBLIC_DELETE_ACCOUNT_URL|PUBLIC_GRIEVANCE_URL|RESPONSE_TIMEFRAME|DELETION_SLA_DAYS|COMPANY_LEGAL_NAME)\]/;
    const hardcodedContactRx = /mailto:|@flowly\.|flowly\.example/i;

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect({
        file: path.relative(root, file),
        hasLiteralPlaceholder: placeholderLiteralRx.test(content),
      }).toEqual({
        file: path.relative(root, file),
        hasLiteralPlaceholder: false,
      });
      if (!file.endsWith('syncBridge.ts')) {
        expect({
          file: path.relative(root, file),
          hasHardcodedContact: hardcodedContactRx.test(content),
        }).toEqual({
          file: path.relative(root, file),
          hasHardcodedContact: false,
        });
      }
    }

    expect(findUnresolvedPlaceholders().length).toBeGreaterThan(0);
    expect(buildGrievanceMailtoUri()).toBeNull();
    const resolvedMailto = buildGrievanceMailtoUri(
      'A. Sharma <grievance@example.org>'
    );
    expect(resolvedMailto).toBe(
      `mailto:grievance@example.org?subject=${encodeURIComponent(GRIEVANCE_MAILTO_SUBJECT)}`
    );
    expect(resolvedMailto).not.toContain('body=');
  });

  it('renders Your data rights & grievances screen with accessible headers, action buttons, and centralized placeholders', async () => {
    const view = await render(<RightsAndGrievancesScreen />);
    const json = JSON.stringify(view.toJSON());
    expect(json).toContain(LEGAL_PLACEHOLDERS.GRIEVANCE_OFFICER_NAME_AND_EMAIL);
    expect(json).toContain(LEGAL_PLACEHOLDERS.CONTACT_EMAIL);
    expect(json).toContain(LEGAL_PLACEHOLDERS.RESPONSE_TIMEFRAME);
    expect(json).toContain(LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL);

    expect(
      view.getByLabelText('Email privacy and grievance contact with subject only')
    ).toBeTruthy();
    expect(
      view.getByLabelText('Open public account deletion instructions page')
    ).toBeTruthy();
  });
});
