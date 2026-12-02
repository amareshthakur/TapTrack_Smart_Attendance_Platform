"use client";

import React, { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Lock,
  Eye,
  EyeOff,
  Clock,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import LeftDecorator from "@/components/sidebar/LeftDecorator";

const resetPasswordSchema = z
  .object({
    otp: z
      .string()
      .length(6, { message: "OTP must be exactly 6 digits" })
      .regex(/^\d+$/, { message: "OTP must contain only numbers" }),
    new_password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters" })
      .max(128),
    confirm_password: z.string().min(1, { message: "Please confirm your password" }),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type ResetPasswordFormType = z.infer<typeof resetPasswordSchema>;

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
};

export default function ResetPassword() {
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormType>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const router = useRouter();
  const [emailFromStorage, setEmailFromStorage] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [timeLeft, setTimeLeft] = useState(300);
  const [canResend, setCanResend] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isReset, setIsReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const email = sessionStorage.getItem("resetEmail") || "";
    setEmailFromStorage(email);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      setCanResend(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const newOtpDigits = [...otpDigits];
    newOtpDigits[index] = value;
    setOtpDigits(newOtpDigits);
    setValue("otp", newOtpDigits.join(""), { shouldValidate: true });
    if (value !== "" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && otpDigits[index] === "" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(pastedData)) {
      const digits = pastedData.split("");
      const newOtpDigits = [...otpDigits];
      digits.slice(0, 6).forEach((digit, index) => {
        newOtpDigits[index] = digit;
      });
      setOtpDigits(newOtpDigits);
      setValue("otp", newOtpDigits.join(""), { shouldValidate: true });
      inputRefs.current[5]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (!canResend || !emailFromStorage) return;
    setIsResending(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailFromStorage }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        alert(data.error || "Failed to resend OTP.");
        return;
      }
      setTimeLeft(300);
      setCanResend(false);
      setOtpDigits(["", "", "", "", "", ""]);
      setValue("otp", "", { shouldValidate: false });
      inputRefs.current[0]?.focus();
      alert("New OTP has been sent to your email!");
    } catch {
      alert("Failed to resend OTP. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  const onSubmit = async (values: ResetPasswordFormType) => {
    if (!emailFromStorage) {
      alert("Email is missing. Please go back to the forgot password page.");
      return;
    }
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: emailFromStorage,
            otp: values.otp,
            new_password: values.new_password,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok) {
        alert(data.error || "Failed to reset password. Please try again.");
        return;
      }
      setIsReset(true);
      sessionStorage.removeItem("resetEmail");
      setTimeout(() => {
        router.push(data.redirectTo || "/login");
      }, 2000);
    } catch {
      alert("Failed to reset password. Please try again.");
    }
  };

  const isEmailMissing = !emailFromStorage;

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center p-4 md:p-6">
      <div className="w-full max-w-6xl bg-linear-to-br from-blue-100 via-sky-100 to-indigo-100 rounded-3xl shadow-2xl border border-white/50 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3">
          <LeftDecorator />

          <div className="p-6 md:p-8 lg:col-span-2">
            <div className="mb-8 text-center lg:text-left">
              <div className="flex items-center justify-center lg:justify-start gap-3 mb-4">
                <div className="w-12 h-12 bg-linear-to-br from-purple-600 to-violet-600 rounded-xl flex items-center justify-center shadow-lg">
                  <ShieldCheck size={24} className="text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-linear-to-r from-purple-700 to-violet-700 bg-clip-text text-transparent">
                    Reset Password
                  </h1>
                  <p className="text-gray-600 mt-1">
                    Enter the OTP sent to:{" "}
                    <span className="font-semibold">
                      {emailFromStorage || "your email"}
                    </span>
                  </p>
                  {isEmailMissing && (
                    <p className="text-sm text-red-600 mt-1">
                      Email not found. Please{" "}
                      <Link
                        href="/forgot-password"
                        className="underline font-semibold"
                      >
                        go back
                      </Link>{" "}
                      and request a new OTP.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 sm:p-6 md:p-8 border border-blue-200/60 shadow-sm max-w-lg mx-auto lg:mx-0">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* OTP Input */}
                <div className="space-y-4">
                  <Label className="text-blue-800 font-semibold flex items-center gap-2">
                    <Lock size={16} />
                    6-Digit Reset Code *
                  </Label>
                  <div
                    className="flex justify-center gap-1.5 sm:gap-3 md:gap-4"
                    onPaste={handlePaste}
                  >
                    {otpDigits.map((digit, index) => (
                      <Input
                        key={index}
                        ref={(el) => {
                          inputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) =>
                          handleOtpChange(index, e.target.value)
                        }
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        disabled={isEmailMissing}
                        className={`w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 text-center text-xl sm:text-2xl font-bold rounded-xl border-2 ${
                          errors.otp
                            ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                            : digit
                              ? "border-purple-400 focus:border-purple-500 focus:ring-purple-500"
                              : "border-blue-200 focus:border-blue-500 focus:ring-blue-500"
                        }`}
                      />
                    ))}
                  </div>
                  <input type="hidden" {...register("otp")} />
                  {errors.otp && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <AlertCircle
                        size={16}
                        className="text-red-500 flex-shrink-0"
                      />
                      <p className="text-sm text-red-600">
                        {errors.otp.message}
                      </p>
                    </div>
                  )}
                </div>

                {/* Timer and Resend */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 p-4 bg-linear-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        timeLeft > 60
                          ? "bg-green-100"
                          : timeLeft > 30
                            ? "bg-yellow-100"
                            : "bg-red-100"
                      }`}
                    >
                      <Clock
                        size={18}
                        className={
                          timeLeft > 60
                            ? "text-green-600"
                            : timeLeft > 30
                              ? "text-yellow-600"
                              : "text-red-600"
                        }
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">
                        Code expires in
                      </p>
                      <p
                        className={`text-lg font-bold ${
                          timeLeft > 60
                            ? "text-green-600"
                            : timeLeft > 30
                              ? "text-yellow-600"
                              : "text-red-600"
                        }`}
                      >
                        {formatTime(timeLeft)}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResendOtp}
                    disabled={!canResend || isResending || isEmailMissing}
                    className={`border-blue-300 hover:bg-blue-50 hover:border-blue-400 rounded-xl ${
                      canResend ? "bg-blue-100" : ""
                    }`}
                  >
                    {isResending ? (
                      <>
                        <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <RefreshCw size={16} className="mr-2" />
                        {canResend ? "Resend Code" : "Resend Available Soon"}
                      </>
                    )}
                  </Button>
                </div>

                {/* New Password */}
                <div className="space-y-3">
                  <Label
                    htmlFor="new_password"
                    className={`font-semibold flex items-center gap-2 ${
                      errors.new_password ? "text-red-600" : "text-blue-800"
                    }`}
                  >
                    <Lock size={16} />
                    New Password *
                  </Label>
                  <div className="relative">
                    <Input
                      id="new_password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter new password"
                      {...register("new_password")}
                      disabled={isEmailMissing}
                      className={`pl-12 pr-12 h-12 rounded-xl text-lg border ${
                        errors.new_password
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                          : "border-blue-200 focus:border-blue-500 focus:ring-blue-500"
                      }`}
                    />
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                      <Lock size={20} />
                    </div>
                    <button
                      type="button"
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-blue-600 transition-colors"
                      onClick={() => setShowPassword((s) => !s)}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {errors.new_password && (
                    <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                      {errors.new_password.message}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div className="space-y-3">
                  <Label
                    htmlFor="confirm_password"
                    className={`font-semibold flex items-center gap-2 ${
                      errors.confirm_password ? "text-red-600" : "text-blue-800"
                    }`}
                  >
                    <Lock size={16} />
                    Confirm Password *
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirm_password"
                      type={showConfirm ? "text" : "password"}
                      placeholder="Confirm new password"
                      {...register("confirm_password")}
                      disabled={isEmailMissing}
                      className={`pl-12 pr-12 h-12 rounded-xl text-lg border ${
                        errors.confirm_password
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                          : "border-blue-200 focus:border-blue-500 focus:ring-blue-500"
                      }`}
                    />
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                      <Lock size={20} />
                    </div>
                    <button
                      type="button"
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-blue-600 transition-colors"
                      onClick={() => setShowConfirm((s) => !s)}
                    >
                      {showConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {errors.confirm_password && (
                    <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                      {errors.confirm_password.message}
                    </p>
                  )}
                </div>

                {/* Submit */}
                <div className="pt-4">
                  <Button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      otpDigits.some((d) => d === "") ||
                      isEmailMissing
                    }
                    className="w-full py-6 bg-linear-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3" />
                        Resetting Password...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} className="mr-2" />
                        Reset Password
                      </>
                    )}
                  </Button>
                </div>

                {/* Success State */}
                {isReset && (
                  <div className="animate-fade-in p-4 bg-linear-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle size={20} className="text-green-600" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-800">
                          Password Reset Successfully!
                        </h4>
                        <p className="text-sm text-green-600">
                          Redirecting you to login...
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Links */}
                <div className="pt-4 text-center space-y-2">
                  <p className="text-gray-600">
                    <Link
                      href="/forgot-password"
                      className="text-blue-600 font-medium hover:text-blue-800 hover:underline transition-colors"
                    >
                      Request a new code
                    </Link>
                  </p>
                  <p className="text-gray-600">
                    <Link
                      href="/login"
                      className="text-blue-600 font-semibold hover:text-blue-800 hover:underline transition-colors"
                    >
                      Back to Login
                    </Link>
                  </p>
                </div>
              </form>
            </div>

            <div className="mt-6 text-center">
              <p className="text-xs text-gray-400 mt-2">
                &copy; {new Date().getFullYear()} Tribhuvan University,
                Pashchimanchal Campus. All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
