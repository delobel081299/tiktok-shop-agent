import classes from "./legal.module.css";

/** A company detail, or a visible amber marker while it is still missing (see src/lib/legal.ts). */
export function Fill({ value, label }: { value: string | null; label: string }) {
  if (value) return <>{value}</>;
  return <mark className={classes.todo}>à compléter : {label}</mark>;
}

/** A statement the team must confirm with a lawyer or a provider before the beta opens. */
export function Verify({ children }: { children: React.ReactNode }) {
  return <mark className={classes.todo}>à vérifier : {children}</mark>;
}
