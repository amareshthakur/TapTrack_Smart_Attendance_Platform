"use client";

import React, { useState, useRef } from "react";
import { Camera, Loader2, UploadCloud } from "lucide-react";
import { getAccessToken } from "@/lib/auth";
import { cn } from "@/lib/utils"; // Assuming utils exists, if not I'll just use template literals or install clsx/tailwind-merge

interface ImageUploadProps {
    currentImage?: string;
    onImageUpdate: (newUrl: string) => Promise<void>;
    className?: string;
    children?: React.ReactNode;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
    currentImage,
    onImageUpdate,
    className,
    children,
}) => {
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith("image/")) {
            alert("Please upload an image file");
            return;
        }

        // Validate file size (10MB)
        if (file.size > 10 * 1024 * 1024) {
            alert("File size must be less than 10MB");
            return;
        }

        try {
            setIsUploading(true);
            const token = getAccessToken();
            if (!token) {
                alert("You must be logged in to upload images");
                return;
            }

            const formData = new FormData();
            formData.append("file", file);

            // Upload to generic upload endpoint
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/upload/image`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            });

            if (!res.ok) {
                throw new Error("Failed to upload image");
            }

            const data = await res.json();
            const newImageUrl = data.url;

            // Update profile with new URL
            await onImageUpdate(newImageUrl);

        } catch (error) {
            console.error("Upload error:", error);
            alert("Failed to upload image. Please try again.");
        } finally {
            setIsUploading(false);
            // Reset input
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const triggerClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isUploading) {
            fileInputRef.current?.click();
        }
    };

    return (
        <div className={cn("relative group", className)}>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
                disabled={isUploading}
            />

            {children ? (
                <div onClick={triggerClick} className="cursor-pointer">
                    {children}
                </div>
            ) : (
                <button
                    type="button"
                    onClick={triggerClick}
                    className="absolute bottom-0 right-0 p-1.5 bg-white rounded-full shadow-md border border-gray-200 text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 cursor-pointer pointer-events-auto z-20"
                    aria-label="Upload profile image"
                >
                    {isUploading ? (
                        <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" />
                    ) : (
                        <Camera className="w-3 h-3 sm:w-4 sm:h-4" />
                    )}
                </button>
            )}
        </div>
    );
};

export default ImageUpload;
