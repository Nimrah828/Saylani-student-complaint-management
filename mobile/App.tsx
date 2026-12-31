import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import {
  loginStudent,
  setMobileAuthToken,
  submitMobileComplaint,
  fetchMyComplaints,
  fetchMyNotifications,
  mobileApi,
  MobileLoginResponse,
} from './src/api/client';
import { registerForPushNotificationsAsync } from './src/services/notifications';

const TRAINER_CATEGORIES = [
  'Trainer Behavior Complaint',
  'Trainer Teaching Method Complaint',
  'Trainer Attendance Complaint',
  'Trainer Late Arrival Complaint',
  'Trainer Absence Complaint',
];

const QUICK_CATEGORIES = [
  'Trainer Late Arrival Complaint',
  'Trainer Teaching Method Complaint',
  'Lab and Computer Equipment Issue',
  'Internet Connectivity Issue',
  'Class Timing Issue',
  'Classroom Environment Issue',
];

type Tab = 'dashboard' | 'submit' | 'notifications';

export default function App() {
  const [user, setUser] = useState<MobileLoginResponse['user'] | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // Login & Password Reset State
  const [authMode, setAuthMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard / Notifications State
  const [complaints, setComplaints] = useState<Array<{ id: string; trackingId: string; title: string; status: string; category: string }>>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; message: string; isRead: boolean }>>([]);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Submit Complaint Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(QUICK_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [trainerName, setTrainerName] = useState('');
  const [classSession, setClassSession] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      const content = notification.request.content;
      if (content.title) {
        setNotifications((prev) => [
          {
            id: notification.request.identifier,
            title: String(content.title),
            message: String(content.body || ''),
            isRead: false,
          },
          ...prev,
        ]);
      }
    });
    return () => sub.remove();
  }, []);

  const loadWorkspace = async () => {
    setLoadingData(true);
    try {
      const [cItems, nData] = await Promise.all([
        fetchMyComplaints(),
        fetchMyNotifications(),
      ]);
      setComplaints(cItems);
      setNotifications(nData.items || []);
    } catch {
      Alert.alert('Sync error', 'Could not refresh complaints from SCMS backend.');
    } finally {
      setLoadingData(false);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing fields', 'Enter both email address and password.');
      return;
    }
    setAuthLoading(true);
    try {
      const data = await loginStudent(email.trim(), password);
      setUser(data.user);
      const token = await registerForPushNotificationsAsync();
      setPushToken(token);
      await loadWorkspace();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Sign in failed. Verify your EXPO_PUBLIC_API_URL and credentials.';
      Alert.alert('Login failed', message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestReset = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Enter your registered email address first.');
      return;
    }
    setAuthLoading(true);
    try {
      const { data } = await mobileApi.post<{ message: string }>('/auth/forgot-password', {
        email: email.trim(),
      });
      Alert.alert('Request sent', data.message || 'Contact campus admin for your 6-digit reset code.');
      setAuthMode('reset');
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not submit password reset request.';
      Alert.alert('Request failed', message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCompleteReset = async () => {
    if (!email.trim() || !/^\d{6}$/.test(resetCode.trim()) || newPassword.length < 8) {
      Alert.alert('Check fields', 'Enter email, 6-digit numeric reset code, and a new password (min 8 chars).');
      return;
    }
    setAuthLoading(true);
    try {
      const { data } = await mobileApi.post<{ message: string }>('/auth/reset-password', {
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      Alert.alert('Password updated', data.message || 'You can now sign in with your new password.');
      setResetCode('');
      setNewPassword('');
      setPassword('');
      setAuthMode('login');
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not reset password. Verify the code and try again.';
      Alert.alert('Reset failed', message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user || !title.trim() || !description.trim()) {
      Alert.alert('Incomplete form', 'Please enter a title and description.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitMobileComplaint({
        title: title.trim(),
        category,
        description: description.trim(),
        complaintDate: new Date().toISOString().slice(0, 10),
        preferredContactMethod: 'In-Portal Only',
        priority: 'Medium',
        campusId: user.campusId,
        courseName: user.studentProfile?.courseName || 'General IT Track',
        batchNumber: user.studentProfile?.batchNumber || 'Batch 12',
        classTiming: user.studentProfile?.classTiming || 'Mon / Wed / Fri · 09:00 AM – 12:00 PM',
        isAnonymous,
        trainerName: TRAINER_CATEGORIES.includes(category) ? trainerName : undefined,
        classSession: TRAINER_CATEGORIES.includes(category) ? classSession : undefined,
      });
      setTitle('');
      setDescription('');
      setTrainerName('');
      setClassSession('');
      Alert.alert('Submitted', `Tracking ID: ${created.trackingId}`);
      setActiveTab('dashboard');
      await loadWorkspace();
    } catch {
      Alert.alert('Submission failed', 'Could not send complaint to server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    setMobileAuthToken(null);
    setUser(null);
    setComplaints([]);
    setNotifications([]);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.authContainer}>
          <Text style={styles.brand}>Saylani SCMS Mobile</Text>
          <Text style={styles.subtitle}>
            Sign in with your student credentials to submit complaints and receive live push status alerts.
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="student@email.com"
              value={email}
              onChangeText={setEmail}
            />

            {authMode === 'login' && (
              <>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  placeholder="Enter password"
                  value={password}
                  onChangeText={setPassword}
                />

                <TouchableOpacity onPress={() => setAuthMode('forgot')} style={styles.linkBtnRight}>
                  <Text style={styles.linkText}>Forgot password?</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Sign In</Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            {authMode === 'forgot' && (
              <>
                <Text style={styles.helperText}>
                  Submit a reset request. Your campus administrator will issue a 6-digit code valid for 15 minutes.
                </Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={handleRequestReset} disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Request Reset Code</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setAuthMode('reset')} style={styles.linkBtnCenter}>
                  <Text style={styles.linkText}>Already have a 6-digit code?</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setAuthMode('login')} style={styles.linkBtnCenter}>
                  <Text style={styles.linkMuted}>Back to sign in</Text>
                </TouchableOpacity>
              </>
            )}

            {authMode === 'reset' && (
              <>
                <Text style={styles.label}>6-Digit Reset Code</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="123456"
                  value={resetCode}
                  onChangeText={(txt) => setResetCode(txt.replace(/\D/g, '').slice(0, 6))}
                />

                <Text style={styles.label}>New Password (min 8 characters)</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  placeholder="Enter new password"
                  value={newPassword}
                  onChangeText={setNewPassword}
                />

                <TouchableOpacity style={styles.primaryBtn} onPress={handleCompleteReset} disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Reset Password</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setAuthMode('login')} style={styles.linkBtnCenter}>
                  <Text style={styles.linkMuted}>Back to sign in</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <Text style={styles.endpointNote}>
            Backend API: {mobileApi.defaults.baseURL}
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Hello, {user.fullName.split(' ')[0]}</Text>
          <Text style={styles.headerSub}>{user.campusName || 'Saylani Mass IT'}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        {(['dashboard', 'submit', 'notifications'] as Tab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'dashboard' ? 'Complaints' : tab === 'submit' ? 'Submit' : 'Alerts'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {activeTab === 'dashboard' && (
          <>
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{complaints.length}</Text>
                <Text style={styles.kpiLbl}>Total</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>
                  {complaints.filter((c) => c.status === 'Resolved').length}
                </Text>
                <Text style={styles.kpiLbl}>Resolved</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>
                  {notifications.filter((n) => !n.isRead).length}
                </Text>
                <Text style={styles.kpiLbl}>Unread</Text>
              </View>
            </View>

            {pushToken ? (
              <Text style={styles.pushStatus}>Push alerts connected on this device.</Text>
            ) : null}

            {loadingData ? (
              <ActivityIndicator color="#0068A5" style={{ marginTop: 24 }} />
            ) : complaints.length === 0 ? (
              <Text style={styles.emptyText}>No complaints submitted yet. Tap Submit to file one.</Text>
            ) : (
              complaints.map((item) => (
                <View key={item.id} style={styles.listCard}>
                  <Text style={styles.mono}>{item.trackingId} · {item.status}</Text>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemMeta}>{item.category}</Text>
                </View>
              ))
            )}
          </>
        )}

        {activeTab === 'submit' && (
          <View style={styles.card}>
            <Text style={styles.label}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {QUICK_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catOption, category === cat && styles.catOptionActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.catText, category === cat && styles.catTextActive]}>
                    {cat.replace(' Complaint', '').replace(' Issue', '')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Complaint Title</Text>
            <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Concise summary" />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
              multiline
              value={description}
              onChangeText={setDescription}
              placeholder="Explain what happened and include lab/session details"
            />

            {TRAINER_CATEGORIES.includes(category) && (
              <>
                <Text style={styles.label}>Trainer Name</Text>
                <TextInput style={styles.input} value={trainerName} onChangeText={setTrainerName} placeholder="Full name" />
                <Text style={styles.label}>Class Session</Text>
                <TextInput style={styles.input} value={classSession} onChangeText={setClassSession} placeholder="e.g. Session 14" />
              </>
            )}

            <View style={styles.switchRow}>
              <Text style={styles.labelInline}>Submit anonymously</Text>
              <Switch value={isAnonymous} onValueChange={setIsAnonymous} trackColor={{ true: '#0068A5' }} />
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Submit Complaint</Text>}
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'notifications' && (
          notifications.length === 0 ? (
            <Text style={styles.emptyText}>No notifications yet.</Text>
          ) : (
            notifications.map((n) => (
              <View key={n.id} style={styles.listCard}>
                <Text style={styles.itemTitle}>{n.title}</Text>
                <Text style={styles.itemMeta}>{n.message}</Text>
              </View>
            ))
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  authContainer: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { fontSize: 26, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#475569', marginBottom: 24, lineHeight: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  signOutText: { fontSize: 13, fontWeight: '600', color: '#0068A5' },
  tabBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: '#0068A5' },
  tabText: { fontSize: 13, fontWeight: '500', color: '#64748B' },
  tabTextActive: { color: '#0068A5', fontWeight: '700' },
  body: { padding: 16, gap: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 18, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 8 },
  labelInline: { fontSize: 13, fontWeight: '500', color: '#334155' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: '#FFFFFF' },
  primaryBtn: { backgroundColor: '#0068A5', borderRadius: 8, paddingVertical: 13, alignItems: 'center', marginTop: 18 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' },
  kpiVal: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  kpiLbl: { fontSize: 11, color: '#64748B', marginTop: 2 },
  pushStatus: { fontSize: 12, color: '#0068A5', fontWeight: '500' },
  listCard: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  mono: { fontSize: 11, fontWeight: '600', color: '#0068A5' },
  itemTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  itemMeta: { fontSize: 12, color: '#64748B' },
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 28, fontSize: 13 },
  endpointNote: { marginTop: 18, fontSize: 11, color: '#64748B', textAlign: 'center' },
  catOption: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', marginRight: 8, backgroundColor: '#FFFFFF' },
  catOptionActive: { borderColor: '#0068A5', backgroundColor: '#EEF7FC' },
  catText: { fontSize: 12, color: '#334155' },
  catTextActive: { color: '#00446E', fontWeight: '600' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  helperText: { fontSize: 12, color: '#475569', lineHeight: 18, marginTop: 10 },
  linkBtnRight: { alignSelf: 'flex-end', marginTop: 8 },
  linkBtnCenter: { alignSelf: 'center', marginTop: 12 },
  linkText: { fontSize: 12, fontWeight: '600', color: '#0068A5' },
  linkMuted: { fontSize: 12, fontWeight: '500', color: '#64748B' },
});
