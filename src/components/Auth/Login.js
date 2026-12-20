import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, Mail, Lock } from "lucide-react";
import { useLogin, useChangePassword } from "../../hooks/useApiHooks";
import { API_ENDPOINTS } from "../../services/api";
import { getApiBaseUrl } from "../../utils/apiConfig";
import {
  setDashboardConfig,
  clearDashboardConfig,
} from "../../utils/dashboardConfig";
import {
  setSession,
  clearAllAuthCookies,
  getAuthToken,
} from "../../utils/cookies";

const REMEMBERED_EMAIL_KEY = "rememberedEmail";

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });

  useEffect(() => {
    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      setFormData((prev) => ({
        ...prev,
        email: savedEmail,
        rememberMe: true,
      }));
    }
  }, []);
  const [dashboardConfigError, setDashboardConfigError] = useState(null);
  const [pendingPasswordChange, setPendingPasswordChange] = useState(null);
  const [changeForm, setChangeForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [changeErrors, setChangeErrors] = useState({});
  const [changePasswordError, setChangePasswordError] = useState(null);
  const login = useLogin();
  const changePassword = useChangePassword();
  const navigate = useNavigate();

  const loading = login.isPending;
  const error = login.error;
  const clearError = () => login.reset();

  // Custom fetch function that doesn't auto-redirect on 401 for dashboard config
  const fetchDashboardConfig = async () => {
    const token = getAuthToken();

    try {
      const response = await fetch(
        `${getApiBaseUrl()}${API_ENDPOINTS.DASHBOARD.CONFIG}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
          },
        },
      );

      if (!response.ok) {
        // Instead of auto-redirecting, return error info
        let errorMessage = `HTTP error! status: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch (e) {
          // If we can't parse error response, use default message
        }
        return { success: false, status: response.status, error: errorMessage };
      }

      const data = await response.json();
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    // Clear dashboard config error when user starts typing
    if (dashboardConfigError) {
      setDashboardConfigError(null);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const completeLogin = async (user, rememberMe, email) => {
    if (rememberMe) {
      localStorage.setItem(REMEMBERED_EMAIL_KEY, email || formData.email);
    } else {
      localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }

    // Tokens are set as httpOnly cookies by the API. The SPA only stores a
    // non-sensitive session marker plus display-only user info.
    setSession(rememberMe ? 30 : 7);

    // Store user information only in localStorage
    // The schoolId is automatically extracted from the API response.
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }

    // Fetch dashboard configuration immediately after login
    try {
      console.log("Fetching dashboard configuration...");
      const configResponse = await fetchDashboardConfig();

      if (configResponse && configResponse.success) {
        setDashboardConfig(configResponse.data);
        console.log(
          "Dashboard config loaded successfully:",
          configResponse.data,
        );
        // Only navigate if config loaded successfully
        navigate("/dashboard");
        return true;
      }

      console.error("Failed to load dashboard config:", configResponse);
      console.error("Config response status:", configResponse?.status);
      console.error("Config response error:", configResponse?.error);

      // Handle specific error cases
      let errorMessage =
        "Failed to load dashboard configuration. Please try logging in again.";

      if (configResponse?.status === 401) {
        errorMessage = "Please log in again.";
        // Clear auth data for 401 errors
        clearAllAuthCookies();
        localStorage.removeItem("authToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        clearDashboardConfig();
      } else if (configResponse?.status >= 500) {
        errorMessage = "Server error. Please try again later.";
      } else if (!configResponse) {
        errorMessage =
          "Unable to connect to dashboard services. Please check your connection.";
      }

      // Show error message and stay on login page
      setDashboardConfigError(errorMessage);
      return false;
    } catch (configError) {
      console.error("Error fetching dashboard config:", configError);
      console.error("Config error details:", {
        message: configError.message,
        stack: configError.stack,
        name: configError.name,
      });

      // Show error message and stay on login page for network errors
      setDashboardConfigError(
        "Unable to connect to dashboard services. Please check your connection and try again.",
      );
      return false;
    }
  };

  const handleChangePasswordInput = (field, value) => {
    setChangeForm((prev) => ({ ...prev, [field]: value }));
    if (changeErrors[field]) {
      setChangeErrors((prev) => ({ ...prev, [field]: null }));
    }
    if (changePasswordError) setChangePasswordError(null);
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    const temporaryPassword = pendingPasswordChange?.temporaryPassword || "";
    const next = {};

    if (!changeForm.newPassword || changeForm.newPassword.length < 6) {
      next.newPassword = "New password must be at least 6 characters";
    } else if (changeForm.newPassword === temporaryPassword) {
      next.newPassword = "New password must differ from the temporary password";
    }
    if (changeForm.newPassword !== changeForm.confirmPassword) {
      next.confirmPassword = "Passwords do not match";
    }

    setChangeErrors(next);
    if (Object.keys(next).length > 0) return;

    setChangePasswordError(null);
    try {
      await changePassword.mutateAsync({
        data: {
          currentPassword: temporaryPassword,
          newPassword: changeForm.newPassword,
        },
      });

      const updatedUser = {
        ...(pendingPasswordChange?.user || {}),
        mustChangePassword: false,
      };
      const rememberMe = Boolean(pendingPasswordChange?.rememberMe);
      const pending = pendingPasswordChange;

      setPendingPasswordChange(null);
      setChangeForm({ newPassword: "", confirmPassword: "" });
      setChangeErrors({});

      await completeLogin(updatedUser, rememberMe, pending?.email);
    } catch (err) {
      setChangePasswordError(
        err?.message || "Failed to change password. Please try again.",
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      // Clear previous errors
      clearError();
      setDashboardConfigError(null);

      // Clear previous authentication data before login
      clearAllAuthCookies();
      localStorage.removeItem("authToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      clearDashboardConfig();

      // Use the TanStack Query login mutation
      const response = await login.mutateAsync({
        data: {
          email: formData.email,
          password: formData.password,
        },
      });

      if (response && response.success) {
        // Temporary passwords must be changed on the login screen before the
        // dashboard or sidebar is ever mounted.
        if (response.data?.user?.mustChangePassword) {
          setPendingPasswordChange({
            user: response.data.user,
            temporaryPassword: formData.password,
            rememberMe: formData.rememberMe,
            email: formData.email,
          });
          setChangeForm({ newPassword: "", confirmPassword: "" });
          setChangeErrors({});
          setChangePasswordError(null);
          return;
        }

        await completeLogin(
          response.data?.user,
          formData.rememberMe,
          formData.email,
        );
      } else {
        // Handle login failure
        console.error("Login failed:", response);
      }
    } catch (err) {
      console.error("Login error:", err);
      // Error is already handled by the TanStack Query hooks
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-blue-600 dark:bg-blue-500 p-3 rounded-xl">
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-white">
            SchoolHub
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mt-2">
            Welcome back! Please sign in to your account
          </p>
        </div>

        {/* Login Form */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {pendingPasswordChange ? (
            <form onSubmit={handleChangePasswordSubmit} className="space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Set a new password
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Hi {pendingPasswordChange.user?.firstName || "there"}, you're
                  signed in with a temporary password. Choose a new password to
                  continue.
                </p>
              </div>

              <div>
                <label
                  htmlFor="newPassword"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  New password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                  </div>
                  <input
                    type="password"
                    id="newPassword"
                    name="newPassword"
                    value={changeForm.newPassword}
                    onChange={(e) =>
                      handleChangePasswordInput("newPassword", e.target.value)
                    }
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    autoFocus
                    required
                  />
                </div>
                {changeErrors.newPassword && (
                  <p className="text-red-500 text-xs mt-1">
                    {changeErrors.newPassword}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirmNewPassword"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Confirm new password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                  </div>
                  <input
                    type="password"
                    id="confirmNewPassword"
                    name="confirmNewPassword"
                    value={changeForm.confirmPassword}
                    onChange={(e) =>
                      handleChangePasswordInput(
                        "confirmPassword",
                        e.target.value,
                      )
                    }
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
                {changeErrors.confirmPassword && (
                  <p className="text-red-500 text-xs mt-1">
                    {changeErrors.confirmPassword}
                  </p>
                )}
              </div>

              {changePasswordError && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                  {changePasswordError}
                </div>
              )}

              <button
                type="submit"
                disabled={changePassword.isPending}
                className="w-full bg-blue-600 dark:bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {changePassword.isPending ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Updating password...
                  </div>
                ) : (
                  "Change password & continue"
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingPasswordChange(null);
                  setChangeForm({ newPassword: "", confirmPassword: "" });
                  setChangeErrors({});
                  setChangePasswordError(null);
                }}
                className="w-full text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
              >
                Back to sign in
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                </div>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Enter your email"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className="w-full pl-10 pr-12 py-3 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400 dark:text-gray-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me and Forgot Password */}
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="rememberMe"
                  name="rememberMe"
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                />
                <label
                  htmlFor="rememberMe"
                  className="ml-2 block text-sm text-gray-700 dark:text-gray-300"
                >
                  Remember me
                </label>
              </div>
              <button
                type="button"
                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors duration-200"
              >
                Forgot password?
              </button>
            </div>

            {/* Error Messages */}
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                {error.message || error}
              </div>
            )}

            {dashboardConfigError && (
              <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-400 px-4 py-3 rounded-lg text-sm">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <svg
                      className="h-4 w-4 text-orange-400 mt-0.5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="ml-2">
                    <p className="font-medium">Configuration Error</p>
                    <p className="text-sm">{dashboardConfigError}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 dark:bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Signing in...
                </div>
              ) : (
                "Sign in"
              )}
            </button>

          </form>
          )}
        </div>

        {/* Footer */}
        {/* <div className="text-center mt-8">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Don't have an account?{" "}
            <button className="text-blue-600 hover:text-blue-800 font-medium transition-colors duration-200">
              Contact Administrator
            </button>
          </p>
        </div> */}
      </div>
    </div>
  );
};

export default Login;
