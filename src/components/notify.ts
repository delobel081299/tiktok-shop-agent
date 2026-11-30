"use client";

import { notifications } from "@mantine/notifications";
import type { ActionResult } from "@/server/actions";

export const notifySuccess = (message: string, title?: string) => notifications.show({ color: "sapin", title, message, autoClose: 4000 });
export const notifyError = (message: string, title = "Oups") => notifications.show({ color: "brique", title, message, autoClose: 7000 });

/** Show the error of a failed action; returns the data on success. */
export function unwrap<T>(res: ActionResult<T>, success?: string): T | undefined {
  if (!res.ok) {
    notifyError(res.error);
    return undefined;
  }
  if (success) notifySuccess(success);
  return res.data;
}

/** Like unwrap, for actions without return value: true on success. */
export function done(res: ActionResult<unknown>, success?: string): boolean {
  if (!res.ok) {
    notifyError(res.error);
    return false;
  }
  if (success) notifySuccess(success);
  return true;
}
