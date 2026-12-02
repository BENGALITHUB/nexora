import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { getAdminProfile, type AdminProfileData } from "../features/admin/adminManagementApi";

export interface AdminContextValue {
    admin: AdminProfileData | null;
    isLoading: boolean;
    refreshAdmin: () => Promise<void>;
    updateAdminState: (updated: Partial<AdminProfileData>) => void;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

export const AdminProvider: React.FC<{ children: ReactNode; initialAdmin?: AdminProfileData | null }> = ({
    children,
    initialAdmin = null,
}) => {
    const [admin, setAdmin] = useState<AdminProfileData | null>(initialAdmin);
    const [isLoading, setIsLoading] = useState<boolean>(!initialAdmin);

    const refreshAdmin = useCallback(async () => {
        try {
            const data = await getAdminProfile();
            setAdmin(data);
        } catch {
            // Silently maintain existing state if fetch fails
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updateAdminState = useCallback((updated: Partial<AdminProfileData>) => {
        setAdmin((prev) => (prev ? { ...prev, ...updated } : null));
    }, []);

    useEffect(() => {
        if (initialAdmin) {
            setAdmin((prev) => ({
                ...(prev || {}),
                ...initialAdmin,
                profilePhoto:
                    initialAdmin.profilePhoto?.secureUrl
                        ? initialAdmin.profilePhoto
                        : prev?.profilePhoto,
            }));
            setIsLoading(false);
        } else {
            refreshAdmin();
        }
    }, [initialAdmin, refreshAdmin]);

    return (
        <AdminContext.Provider value={{ admin, isLoading, refreshAdmin, updateAdminState }}>
            {children}
        </AdminContext.Provider>
    );
};

export function useAdmin(): AdminContextValue {
    const context = useContext(AdminContext);
    if (!context) {
        return {
            admin: null,
            isLoading: false,
            refreshAdmin: async () => {},
            updateAdminState: () => {},
        };
    }
    return context;
}
