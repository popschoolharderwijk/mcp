import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './components/AuthProvider';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ThemedToaster } from './components/ThemedToaster';
import { ThemeProvider } from './components/ThemeProvider';
import Account from './pages/Account';
import Agenda from './pages/Agenda';
import AgreementDetail from './pages/AgreementDetail';
import Agreements from './pages/Agreements';
import AgreementWizard from './pages/AgreementWizard';
import Announcements from './pages/Announcements';
import AppSettings from './pages/AppSettings';
import AuthCallback from './pages/AuthCallback';
import AuthConfirm from './pages/AuthConfirm';
import Dashboard from './pages/Dashboard';
import LessonFormInfo from './pages/LessonFormInfo';
import LessonForms from './pages/LessonForms';
import LessonGroups from './pages/LessonGroups';
import LessonGroupWizard from './pages/LessonGroupWizard';
import LessonTypeInfo from './pages/LessonTypeInfo';
import LessonTypes from './pages/LessonTypes';
import Login from './pages/Login';
import Mandates from './pages/Mandates';
import MyStatistics from './pages/MyStatistics';
import MyStudents from './pages/MyStudents';
import MyTrial from './pages/MyTrial';
import NotFound from './pages/NotFound';
import Pay from './pages/Pay';
import Projects from './pages/Projects';
import PublicSignup from './pages/PublicSignup';
import Reports from './pages/Reports';
import RoomInfo from './pages/RoomInfo';
import Rooms from './pages/Rooms';
import SignupConfirm from './pages/SignupConfirm';
import SignupRequests from './pages/SignupRequests';
import StripeCheckoutStart from './pages/StripeCheckoutStart';
import StudentDetail from './pages/StudentDetail';
import Students from './pages/Students';
import TeacherDetail from './pages/TeacherDetail';
import TeacherMyAvailability from './pages/TeacherMyAvailability';
import TeacherMyLessonTypes from './pages/TeacherMyLessonTypes';
import Teachers from './pages/Teachers';
import TrialLessons from './pages/TrialLessons';
import UserDetail from './pages/UserDetail';
import UserManual from './pages/UserManual';
import Users from './pages/Users';

const App = () => (
	<BrowserRouter>
		<ThemeProvider defaultTheme="system">
			<AuthProvider>
				<Routes>
					<Route path="/login" element={<Login />} />
					<Route path="/auth/callback" element={<AuthCallback />} />
					<Route path="/auth/confirm" element={<AuthConfirm />} />
					<Route path="/signup" element={<PublicSignup />} />
					<Route path="/signup/confirm" element={<SignupConfirm />} />
					<Route path="/pay" element={<Pay />} />
					<Route path="/stripe/checkout/start" element={<StripeCheckoutStart />} />

					{/* Protected dashboard routes */}
					<Route
						element={
							<ProtectedRoute>
								<DashboardLayout />
							</ProtectedRoute>
						}
					>
						<Route path="/" element={<Dashboard />} />
						<Route path="/agenda" element={<Agenda />} />
						<Route path="/users/:userId/:tab" element={<UserDetail />} />
						<Route path="/users/:userId" element={<UserDetail />} />
						<Route path="/users" element={<Users />} />
						<Route path="/lesson-types" element={<LessonTypes />} />
						<Route path="/lesson-types/new" element={<LessonTypeInfo />} />
						<Route path="/lesson-types/:id/:tab" element={<LessonTypeInfo />} />
						<Route path="/lesson-types/:id" element={<LessonTypeInfo />} />
						<Route path="/lesson-forms" element={<LessonForms />} />
						<Route path="/lesson-forms/new" element={<LessonFormInfo />} />
						<Route path="/lesson-forms/:id/:tab" element={<LessonFormInfo />} />
						<Route path="/lesson-forms/:id" element={<LessonFormInfo />} />
						<Route path="/rooms" element={<Rooms />} />
						<Route path="/rooms/new" element={<RoomInfo />} />
						<Route path="/rooms/:id" element={<RoomInfo />} />
						<Route path="/agreements" element={<Agreements />} />
						<Route path="/mandates" element={<Mandates />} />
						<Route path="/mandates/:tab" element={<Mandates />} />
						<Route path="/lesson-groups" element={<LessonGroups />} />
						<Route path="/lesson-groups/new" element={<LessonGroupWizard />} />
						<Route path="/lesson-groups/:id" element={<LessonGroupWizard />} />
						<Route path="/agreements/new" element={<AgreementWizard />} />
						<Route path="/agreements/:id/edit" element={<Navigate to=".." relative="path" replace />} />
						<Route path="/agreements/:id/:tab?" element={<AgreementDetail />} />
						<Route path="/signup-requests" element={<SignupRequests />} />
						<Route path="/trial-lessons" element={<TrialLessons />} />
						<Route path="/my-trial" element={<MyTrial />} />

						<Route path="/settings" element={<AppSettings />} />
						<Route path="/settings/:tab" element={<AppSettings />} />
						<Route path="/account" element={<Navigate to="/account/personal" replace />} />
						<Route path="/account/personal" element={<Account defaultTab="personal" />} />
						<Route path="/account/address" element={<Account defaultTab="address" />} />
						<Route path="/account/parent" element={<Account defaultTab="parent" />} />
						<Route path="/account/appearance" element={<Account defaultTab="appearance" />} />
						<Route path="/account/security" element={<Account defaultTab="security" />} />
						<Route path="/account/danger" element={<Account defaultTab="danger" />} />
						<Route path="/projects" element={<Projects />} />
						<Route path="/teachers" element={<Teachers />} />
						<Route path="/teachers/availability" element={<Teachers />} />
						<Route path="/teachers/my-statistics" element={<MyStatistics />} />
						<Route path="/teachers/my-lesson-types" element={<TeacherMyLessonTypes />} />
						<Route path="/teachers/my-availability" element={<TeacherMyAvailability />} />
						<Route path="/teachers/:id/:tab" element={<TeacherDetail />} />
						<Route path="/teachers/:id" element={<TeacherDetail />} />
						<Route path="/students" element={<Students />} />
						<Route path="/students/my-students" element={<MyStudents />} />
						<Route path="/students/:userId/:tab" element={<StudentDetail />} />
						<Route path="/students/:userId" element={<StudentDetail />} />
						<Route path="/reports" element={<Reports />} />
						<Route path="/announcements" element={<Announcements />} />
						<Route path="/manual" element={<UserManual />} />
					</Route>

					<Route path="*" element={<NotFound />} />
				</Routes>
				<ThemedToaster />
			</AuthProvider>
		</ThemeProvider>
	</BrowserRouter>
);

export default App;
