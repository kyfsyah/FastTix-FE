"use client";

import React from "react";
import UserForm from "./UserForm";

interface EditUserPageProps {
  userId: number;
}

export default function EditUserPage({ userId }: EditUserPageProps) {
  return <UserForm mode="edit" userId={userId} />;
}
