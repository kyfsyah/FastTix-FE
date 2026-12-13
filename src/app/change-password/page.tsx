import React from "react";
import type { Metadata } from "next";
import AccountShell from "@/app/components/profile/AccountShell";
import ChangePasswordPanel from "@/app/components/account/ChangePasswordPanel";

export const metadata: Metadata = {
  title: "Change Password - FastTix",
  description: "Update your FastTix account password securely.",
};

export default function CustomerChangePasswordRoute() {
  return (
    <AccountShell>
      <ChangePasswordPanel variant="customer" />
    </AccountShell>
  );
}
