import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DarkModeProvider } from "./context/DarkModeContext";
import { UIProvider } from "./context/UIProvider";
import Login from "./components/Auth/Login";
import Dashboard from "./components/Dashboard/Dashboard";
import Teachers from "./components/Teachers/Teachers";
import AddTeacher from "./components/Teachers/AddTeacher";
import TeacherDetail from "./components/Teachers/TeacherDetail";
import EditTeacher from "./components/Teachers/EditTeacher";
import Students from "./components/Students/Students";
import AddStudent from "./components/Students/AddStudent";
import EditStudent from "./components/Students/EditStudent";
import StudentDetail from "./components/Students/StudentDetail";
import Classes from "./components/Classes/Classes";
import Subjects from "./components/Subjects/Subjects";
import SubjectDetail from "./components/Subjects/SubjectDetail";
import Fees from "./components/Fees/Fees";
import FeeCreation from "./components/Fees/FeeCreation";
import RecordPayment from "./components/Fees/RecordPayment";
import PaymentHistory from "./components/Fees/PaymentHistory";
import InstallmentTemplates from "./components/Fees/InstallmentTemplates";
import Attendance from "./components/Attendance/Attendance";
import Profile from "./components/Profile/Profile";
import Settings from "./components/Settings/Settings";
import ChangePassword from "./components/Auth/ChangePassword";
import Examinations from "./components/Examinations/Examinations";
import CreateExam from "./components/Examinations/CreateExam";
import ExamDetail from "./components/Examinations/ExamDetail";
import ReportCard from "./components/Examinations/ReportCard";
import Promotions from "./components/Examinations/Promotions";
import ExamSettings from "./components/Examinations/ExamSettings";
import Layout from "./components/Layout/Layout";
import { isAuthenticated } from "./utils/cookies";
import { getDashboardConfig } from "./utils/dashboardConfig";
import "./index.css";

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
    },
  },
});

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  return isAuthenticated() ? children : <Navigate to="/login" />;
};

const getStoredRole = () => {
  const config = getDashboardConfig();
  if (config?.role) return String(config.role).toLowerCase();
  try {
    const localUser = JSON.parse(localStorage.getItem("user") || "{}");
    return String(localUser.role || "").toLowerCase();
  } catch (e) {
    return "";
  }
};

// Blocks hidden modules (e.g. Fees/Teachers for teachers) even on direct URL.
const FeatureRoute = ({ feature, children }) => {
  const role = getStoredRole();
  const config = getDashboardConfig();

  if (role === "teacher" && (feature === "fees" || feature === "teachers")) {
    return <Navigate to="/dashboard" replace />;
  }

  const enabledIds = (config?.features || [])
    .filter((f) => f.enabled !== false)
    .map((f) => f.id || f.name);

  if (config && enabledIds.length > 0 && !enabledIds.includes(feature)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Promotion actions are restricted to school admins.
const AdminRoute = ({ children }) => {
  const config = getDashboardConfig();
  const role = getStoredRole();
  if (
    role === "admin" ||
    config?.permissions?.canViewPromotions === true
  ) {
    return children;
  }
  return <Navigate to="/dashboard" replace />;
};

function App() {
  return (
    <DarkModeProvider>
      <QueryClientProvider client={queryClient}>
        <UIProvider>
        <Router>
          <div className="App">
            <Routes>
              {/* Public Routes */}
              <Route path="/login" element={<Login />} />

              {/* Protected Routes */}
              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <Layout>
                      <Routes>
                        <Route
                          path="/"
                          element={<Navigate to="/dashboard" />}
                        />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route
                          path="/teachers"
                          element={
                            <FeatureRoute feature="teachers">
                              <Teachers />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/teachers/add"
                          element={
                            <FeatureRoute feature="teachers">
                              <AddTeacher />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/teachers/:id"
                          element={
                            <FeatureRoute feature="teachers">
                              <TeacherDetail />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/teachers/:id/edit"
                          element={
                            <FeatureRoute feature="teachers">
                              <EditTeacher />
                            </FeatureRoute>
                          }
                        />
                        <Route path="/students" element={<Students />} />
                        <Route path="/students/add" element={<AddStudent />} />
                        <Route
                          path="/students/:id"
                          element={<StudentDetail />}
                        />
                        <Route
                          path="/students/:id/edit"
                          element={<EditStudent />}
                        />
                        <Route path="/classes" element={<Classes />} />
                        <Route path="/attendance" element={<Attendance />} />
                        <Route path="/subjects" element={<Subjects />} />
                        <Route
                          path="/subjects/:id"
                          element={<SubjectDetail />}
                        />
                        <Route
                          path="/fees"
                          element={
                            <FeatureRoute feature="fees">
                              <Fees />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/fees/create"
                          element={
                            <FeatureRoute feature="fees">
                              <FeeCreation />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/fees/templates"
                          element={
                            <FeatureRoute feature="fees">
                              <InstallmentTemplates />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/fees/payment/:studentId"
                          element={
                            <FeatureRoute feature="fees">
                              <RecordPayment />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/fees/history/:studentId"
                          element={
                            <FeatureRoute feature="fees">
                              <PaymentHistory />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/examinations"
                          element={<Examinations />}
                        />
                        <Route
                          path="/examinations/new"
                          element={<CreateExam />}
                        />
                        <Route
                          path="/examinations/promotions"
                          element={
                            <AdminRoute>
                              <FeatureRoute feature="examinations">
                                <Promotions />
                              </FeatureRoute>
                            </AdminRoute>
                          }
                        />
                        <Route
                          path="/examinations/settings"
                          element={<ExamSettings />}
                        />
                        <Route
                          path="/examinations/:examId"
                          element={<ExamDetail />}
                        />
                        <Route
                          path="/examinations/students/:studentId/report-card"
                          element={<ReportCard />}
                        />
                        <Route path="/profile" element={<Profile />} />
                        <Route
                          path="/change-password"
                          element={<ChangePassword />}
                        />
                        <Route path="/settings" element={<Settings />} />
                      </Routes>
                    </Layout>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </div>
        </Router>
        </UIProvider>
      </QueryClientProvider>
    </DarkModeProvider>
  );
}

export default App;
