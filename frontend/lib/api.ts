import Cookies from "js-cookie";

/**
 * Centralized API client with security features
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

// API error class for better error handling
export class APIError extends Error {
    status: number;
    data: any;

    constructor(message: string, status: number, data?: any) {
        super(message);
        this.name = "APIError";
        this.status = status;
        this.data = data;
    }
}

/**
 * Base fetch wrapper with authentication and error handling
 */
async function apiFetch(
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = Cookies.get("access_token");

    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    // Merge with any additional headers from options
    if (options.headers) {
        // Normalize HeadersInit to Record<string, string>
        if (options.headers instanceof Headers) {
            options.headers.forEach((value, key) => {
                headers[key] = value;
            });
        } else if (Array.isArray(options.headers)) {
            options.headers.forEach(([key, value]) => {
                headers[key] = value;
            });
        } else {
            Object.assign(headers, options.headers);
        }
    }

    const url = `${API_BASE_URL}${endpoint}`;

    try {
        const response = await fetch(url, {
            ...options,
            headers,
            credentials: "include", // Include cookies in requests
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                error: response.statusText,
            }));
            throw new APIError(
                errorData.error || `HTTP ${response.status}`,
                response.status,
                errorData
            );
        }

        return response;
    } catch (error) {
        if (error instanceof APIError) {
            throw error;
        }
        throw new APIError(
            error instanceof Error ? error.message : "Network error",
            0
        );
    }
}

/**
 * API Client with typed methods
 */
export const apiClient = {
    /**
     * GET request
     */
    async get<T>(endpoint: string): Promise<T> {
        const response = await apiFetch(endpoint, { method: "GET" });
        return response.json();
    },

    /**
     * POST request
     */
    async post<T>(endpoint: string, data?: any): Promise<T> {
        const response = await apiFetch(endpoint, {
            method: "POST",
            body: JSON.stringify(data),
        });
        return response.json();
    },

    /**
     * PUT request
     */
    async put<T>(endpoint: string, data?: any): Promise<T> {
        const response = await apiFetch(endpoint, {
            method: "PUT",
            body: JSON.stringify(data),
        });
        return response.json();
    },

    /**
     * PATCH request
     */
    async patch<T>(endpoint: string, data?: any): Promise<T> {
        const response = await apiFetch(endpoint, {
            method: "PATCH",
            body: JSON.stringify(data),
        });
        return response.json();
    },

    /**
     * DELETE request
     */
    async delete<T>(endpoint: string): Promise<T> {
        const response = await apiFetch(endpoint, { method: "DELETE" });
        return response.json();
    },

    /**
     * Upload file (multipart/form-data)
     */
    async uploadFile<T>(endpoint: string, file: File, fieldName: string = "file"): Promise<T> {
        const token = Cookies.get("access_token");
        const formData = new FormData();
        formData.append(fieldName, file);

        const headers: HeadersInit = {};
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "POST",
            headers,
            body: formData,
            credentials: "include",
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({
                error: response.statusText,
            }));
            throw new APIError(
                errorData.error || `HTTP ${response.status}`,
                response.status,
                errorData
            );
        }

        return response.json();
    },
};

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
    return !!Cookies.get("access_token");
}

/**
 * Handle API errors consistently
 */
export function handleAPIError(error: unknown): string {
    if (error instanceof APIError) {
        // Handle specific error codes
        switch (error.status) {
            case 401:
                // Unauthorized - redirect to login
                if (typeof window !== "undefined") {
                    Cookies.remove("access_token");
                    window.location.href = "/login";
                }
                return "Session expired. Please login again.";
            case 403:
                return "You don't have permission to perform this action.";
            case 404:
                return "Resource not found.";
            case 429:
                return "Too many requests. Please try again later.";
            case 500:
                return "Server error. Please try again later.";
            default:
                return error.message || "An error occurred.";
        }
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "An unexpected error occurred.";
}
