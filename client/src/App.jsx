import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { io as createSocket } from 'socket.io-client';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import VerifyOrderPage from './pages/VerifyOrderPage';
import DashboardPage from './pages/DashboardPage';
import ApplicationsListPage from './pages/ApplicationsListPage';
import NewApplicationPage from './pages/NewApplicationPage';
import ApplicationDetailPage from './pages/ApplicationDetailPage';
import AlertsPage from './pages/AlertsPage';
import MapPage from './pages/MapPage';
import AdminPage from './pages/AdminPage';

function playAlarmTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.setValueAtTime(920, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

export default function App() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getStoredToken()));
  const [selectedAlertId, setSelectedAlertId] = useState('');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);

  const [summary, setSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [devices, setDevices] = useState([]);
  const [applications, setApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const alarmRef = useRef(alarmEnabled);
  alarmRef.current = alarmEnabled;

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const loadWorkspaceData = useCallback(async (currentUser) => {
    if (!currentUser) return;
    const canSeeAlerts = currentUser.role !== 'APPLICANT';

    const tasks = [
      api
        .getApplications()
        .then((res) => setApplications(res?.applications || []))
        .catch(() => setApplications([])),
      api.getNotifications().then(setNotifications).catch(() => setNotifications([])),
    ];

    if (canSeeAlerts) {
      tasks.push(
        api.getSummary().then(setSummary).catch(() => {}),
        api.getAlerts().then(setAlerts).catch(() => setAlerts([])),
        api.getDevices().then(setDevices).catch(() => setDevices([]))
      );
    }

    await Promise.all(tasks);
    setRefreshSignal((s) => s + 1);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    api
      .me()
      .then((u) => {
        setUser(u);
        return loadWorkspaceData(u);
      })
      .catch(() => {
        setStoredToken('');
        setUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, [loadWorkspaceData]);

  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;

    const socket = createSocket('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('alert:new', (alert) => {
      if (alarmRef.current && (alert.severity === 'HIGH' || alert.severity === 'MEDIUM')) {
        playAlarmTone();
      }
      showToast(`LIVE ${alert.severity} ALERT: ${alert.areaName}`, 'error');
      loadWorkspaceData(user);
    });

    socket.on('alert:evidence', (ev) => {
      showToast(`Camera evidence attached for ${ev.eventId}`);
      loadWorkspaceData(user);
    });

    socket.on('alert:escalated', (al) => {
      if (alarmRef.current) playAlarmTone();
      showToast(`Escalated to Sub-Collector: ${al.alertId}`, 'error');
      loadWorkspaceData(user);
    });

    socket.on('alert:updated', () => loadWorkspaceData(user));
    socket.on('device:heartbeat', () => loadWorkspaceData(user));
    socket.on('device:offline', (d) => {
      showToast(`Device ${d.deviceId} went OFFLINE!`, 'error');
      loadWorkspaceData(user);
    });

    return () => {
      socket.disconnect();
      setSocketConnected(false);
    };
  }, [user, loadWorkspaceData, showToast]);

  function handleLoginSuccess({ token, user: loggedUser }) {
    setStoredToken(token);
    setUser(loggedUser);
    loadWorkspaceData(loggedUser);
    showToast(`Signed in as ${loggedUser.name} (${loggedUser.role}).`);
    navigate('/dashboard');
  }

  function handleLogout() {
    setStoredToken('');
    setUser(null);
    setAlerts([]);
    setApplications([]);
    setDevices([]);
    setSummary(null);
    navigate('/login');
  }

  function handleSelectAlert(alertId) {
    setSelectedAlertId(alertId);
    navigate('/alerts');
  }

  if (authLoading) {
    return (
      <div className="min-h-dvh bg-[#F7F8F5] flex items-center justify-center p-6 text-sm text-[#4F6258] font-semibold">
        Restoring ARBOR-KK session...
      </div>
    );
  }

  const openAlertCount = alerts.filter((a) => a.status !== 'RESOLVED').length;

  return (
    <Routes>
      {/* Always public QR verification page (zero PII, no auth required) */}
      <Route path="/verify/:orderNumber" element={<VerifyOrderPage />} />

      {/* Public Login route */}
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <LoginPage onLoginSuccess={handleLoginSuccess} />}
      />

      {/* Protected Workspace Shell */}
      <Route
        path="/*"
        element={
          !user ? (
            <Navigate to="/login" replace />
          ) : (
            <div className="min-h-dvh flex flex-col bg-[#F7F8F5] text-[#111E15]">
              <Navbar
                user={user}
                openAlertCount={openAlertCount}
                alarmEnabled={alarmEnabled}
                onToggleAlarm={() => setAlarmEnabled((v) => !v)}
                socketConnected={socketConnected}
                onLogout={handleLogout}
              />

              {toast && (
                <div
                  className={`no-print animate-toast-enter fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-3 rounded-xl shadow-[0_8px_24px_rgba(17,30,21,0.18)] border text-xs font-semibold flex items-center gap-2.5 ${
                    toast.type === 'error'
                      ? 'bg-[#A91101] text-white border-[#FECACA]/40'
                      : 'bg-[#162A1B] text-white border-[#4A5D23]/40'
                  }`}
                >
                  {toast.type === 'error' ? (
                    <AlertTriangle className="w-4 h-4 text-white shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#74C365] shrink-0" />
                  )}
                  <span>{toast.message}</span>
                </div>
              )}

              <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-5 flex-1">
                <Routes>
                  <Route
                    path="/dashboard"
                    element={
                      <DashboardPage
                        user={user}
                        summary={summary}
                        applications={applications}
                        alerts={alerts}
                        notifications={notifications}
                        onSelectAlert={handleSelectAlert}
                      />
                    }
                  />
                  <Route
                    path="/applications"
                    element={<ApplicationsListPage user={user} applications={applications} />}
                  />
                  <Route
                    path="/applications/new"
                    element={
                      <NewApplicationPage
                        user={user}
                        showToast={showToast}
                        onRefresh={() => loadWorkspaceData(user)}
                      />
                    }
                  />
                  <Route
                    path="/applications/:id"
                    element={
                      <ApplicationDetailPage
                        user={user}
                        showToast={showToast}
                        onRefresh={() => loadWorkspaceData(user)}
                      />
                    }
                  />
                  <Route
                    path="/alerts"
                    element={
                      user.role === 'APPLICANT' ? (
                        <Navigate to="/applications" replace />
                      ) : (
                        <AlertsPage
                          user={user}
                          selectedAlertId={selectedAlertId}
                          onSelectAlertId={setSelectedAlertId}
                          onRefresh={() => loadWorkspaceData(user)}
                          showToast={showToast}
                          refreshSignal={refreshSignal}
                        />
                      )
                    }
                  />
                  <Route
                    path="/map"
                    element={
                      <MapPage
                        permits={applications}
                        devices={devices}
                        alerts={alerts}
                        onSelectAlert={user.role !== 'APPLICANT' ? handleSelectAlert : null}
                      />
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      user.role === 'APPLICANT' ? (
                        <Navigate to="/applications" replace />
                      ) : (
                        <AdminPage
                          user={user}
                          devices={devices}
                          onRefresh={() => loadWorkspaceData(user)}
                          showToast={showToast}
                        />
                      )
                    }
                  />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </main>

              <footer className="no-print bg-[#162A1B] text-white/75 text-xs py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] px-4 sm:px-6 border-t border-white/10">
                <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
                  <span>
                    ARBOR-KK · Kanniyakumari District Tree-Cutting Permission &amp; Monitoring · KKH-42
                  </span>
                  <span className="font-mono text-[11px] text-white/60">
                    The system supports officials. The competent authority decides. · Dummy/Sample Data Only
                  </span>
                </div>
              </footer>
            </div>
          )
        }
      />
    </Routes>
  );
}
