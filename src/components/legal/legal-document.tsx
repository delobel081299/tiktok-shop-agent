import dayjs from "dayjs";
import "dayjs/locale/fr.js";
import { LEGAL_UPDATED_AT } from "@/lib/legal";
import classes from "./legal.module.css";

/** « 1er décembre 2026 », « 2 décembre 2026 ». */
function frenchDate(iso: string) {
  const d = dayjs(iso).locale("fr");
  return `${d.date() === 1 ? "1er" : d.date()} ${d.format("MMMM YYYY")}`;
}

/** One legal document: a single h1, its last update, an optional lead, then the sections (h2). */
export function LegalDocument({ title, lead, children }: { title: string; lead?: React.ReactNode; children: React.ReactNode }) {
  return (
    <article>
      <header className={classes.head}>
        <h1 className={classes.title}>{title}</h1>
        <p className={classes.updated}>Dernière mise à jour : {frenchDate(LEGAL_UPDATED_AT)}</p>
        {lead && <p className={classes.lead}>{lead}</p>}
      </header>
      <div className={classes.prose}>{children}</div>
    </article>
  );
}

export function LegalTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className={classes.tableWrap}>
      <table className={classes.table}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
