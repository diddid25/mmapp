/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ReactNode } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useAppContext } from './context/AppContext';
import { LoginScreen } from './pages/LoginPage';
import { MemberDashboardScreen } from './pages/MemberDashboardPage';
import { SignupFlow } from './pages/SignupPage';
import { DashboardScreen } from './pages/TrainerDashboardPage';
import { DEFAULT_TRAINER_CODE } from './services/workspaceService';

function AppRouter() {
  const {
    theme,
    toggleTheme,
    route,
    setRoute,
    session,
    viewRole,
    setViewRole,
    loginNotice,
    setLoginNotice,
    todayKey,
    members,
    operatingSettings,
    scheduleMap,
    setScheduleMap,
    approvalRequests,
    setApprovalRequests,
    payments,
    setPayments,
    activeMember,
    activeMemberTrainer,
    defaultWorkspaceTrainer,
    workspaceTrainerMeta,
    handleUpdateMember,
    handleSaveOperatingSettings,
    handleRequestBooking,
    handleCancelBooking,
    handleChangeTrainer,
    handleLogout,
    enterDemoDashboard,
    completeLogin,
  } = useAppContext();

  let activeContent: ReactNode;

  if (route === 'dashboard') {
    if (viewRole === 'member') {
      activeContent = (
        <MemberDashboardScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onSwitchToTrainer={() => setViewRole('trainer')}
          onLogout={handleLogout}
          member={activeMember}
          trainerName={activeMemberTrainer.name}
          trainerEmail={activeMemberTrainer.email}
          trainerCenterName={activeMemberTrainer.centerName}
          trainerCode={activeMemberTrainer.code}
          defaultWorkspaceTrainer={defaultWorkspaceTrainer}
          onChangeTrainer={handleChangeTrainer}
          todayKey={todayKey}
          scheduleMap={scheduleMap}
          operatingSettings={operatingSettings}
          onRequestBooking={handleRequestBooking}
          onCancelBooking={handleCancelBooking}
        />
      );
    } else {
      activeContent = (
        <DashboardScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onSwitchToMember={() => setViewRole('member')}
          onLogout={handleLogout}
          session={session}
          trainerCode={
            session?.mode === 'authenticated'
              ? session.trainerCode || workspaceTrainerMeta?.trainerCode
              : DEFAULT_TRAINER_CODE
          }
          todayKey={todayKey}
          scheduleMap={scheduleMap}
          setScheduleMap={setScheduleMap}
          approvalRequests={approvalRequests}
          setApprovalRequests={setApprovalRequests}
          payments={payments}
          setPayments={setPayments}
          members={members}
          onUpdateMember={handleUpdateMember}
          operatingSettings={operatingSettings}
          onSaveOperatingSettings={handleSaveOperatingSettings}
        />
      );
    }
  } else if (
    route === 'signup-role' ||
    route === 'signup-trainer' ||
    route === 'signup-member-info' ||
    route === 'signup-member-code'
  ) {
    activeContent = (
      <SignupFlow
        route={route}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={setRoute}
        onCompleteSignup={(notice) => {
          setLoginNotice(notice);
          setRoute('login');
        }}
      />
    );
  } else {
    activeContent = (
      <LoginScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        bannerNotice={loginNotice}
        onDismissBanner={() => setLoginNotice(null)}
        onNavigateSignup={() => {
          setLoginNotice(null);
          setRoute('signup-role');
        }}
        onEnterDemoDashboard={enterDemoDashboard}
        onLoginSuccess={completeLogin}
      />
    );
  }

  return activeContent;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
