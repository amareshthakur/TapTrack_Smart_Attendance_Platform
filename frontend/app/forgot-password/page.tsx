"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowRight, CheckCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import LeftDecorator from "@/components/sidebar/LeftDecorator";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, { message: "Email is required" })
    .email({ message: "Invalid email address" }),
});

type ForgotPasswordFormType = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPassword() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormType>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const router = useRouter();
  const [isSent, setIsSent] = useState(false);

  const onSubmit = async (values: ForgotPasswordFormType) => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: values.email }),
        }
      );

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        alert(data.error || "Something went wrong. Please try again.");
        return;
      }

      sessionStorage.setItem("resetEmail", values.email);
      setIsSent(true);

      setTimeout(() => {
        router.push("/reset-password");
      }, 1500);
    } catch {
      alert("Failed to send reset OTP. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center p-4 md:p-6">
      <div className="w-full max-w-6xl bg-linear-to-br from-blue-100 via-sky-100 to-indigo-100 rounded-3xl shadow-2xl border border-white/50 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3">
          <LeftDecorator />

          <div className="p-6 md:p-8 lg:col-span-2">
            <div className="mb-8 text-center lg:text-left">
              <div className="flex items-center justify-center lg:justify-start gap-3 mb-4">
                <div className="w-12 h-12 bg-linear-to-br from-orange-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg">
                  <Mail size={24} className="text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-linear-to-r from-orange-600 to-amber-700 bg-clip-text text-transparent">
                    Forgot Password
                  </h1>
                  <p className="text-gray-600 mt-1">
                    Enter your registered email to receive a reset code
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 sm:p-6 md:p-8 border border-blue-200/60 shadow-sm max-w-lg mx-auto lg:mx-0">
              {isSent ? (
                <div className="animate-fade-in p-6 bg-linear-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl text-center">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle size={32} className="text-green-600" />
                  </div>
                  <h3 className="font-semibold text-green-800 text-lg">
                    OTP Sent!
                  </h3>
                  <p className="text-green-600 mt-2">
                    Check your email inbox for the 6-digit reset code.
                    Redirecting...
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-6"
                >
                  <div className="space-y-3">
                    <Label
                      htmlFor="email"
                      className={`font-semibold flex items-center gap-2 ${
                        errors.email ? "text-red-600" : "text-blue-800"
                      }`}
                    >
                      <Mail size={16} />
                      Campus Email Address *
                    </Label>
                    <div className="relative">
                      <Input
                        id="email"
                        type="email"
                        placeholder="pas078bei023@wrc.edu.np"
                        {...register("email")}
                        className={`pl-12 h-12 rounded-xl text-lg border ${
                          errors.email
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                            : "border-blue-200 focus:border-blue-500 focus:ring-blue-500"
                        }`}
                      />
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                        <Mail size={20} />
                      </div>
                    </div>
                    {errors.email && (
                      <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="pt-4">
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-6 bg-linear-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3" />
                          Sending OTP...
                        </>
                      ) : (
                        <>
                          Send Reset Code
                          <ArrowRight size={18} className="ml-2" />
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="pt-4 text-center">
                    <p className="text-gray-600">
                      Remember your password?{" "}
                      <Link
                        href="/login"
                        className="text-blue-600 font-semibold hover:text-blue-800 hover:underline transition-colors"
                      >
                        Back to Login
                      </Link>
                    </p>
                  </div>
                </form>
              )}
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
