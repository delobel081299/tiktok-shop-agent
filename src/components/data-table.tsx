"use client";

import { DataTable as MantineDataTable, type DataTableProps } from "mantine-datatable";

export type { DataTableColumn, DataTableSortStatus } from "mantine-datatable";

/** Fallback for tables that do not say what belongs in them; prefer a contextual `noRecordsText`. */
export const DEFAULT_NO_RECORDS_TEXT = "Rien à afficher pour l’instant";

const SORT_LABELS = { unsorted: "Non trié", ascending: "Tri croissant", descending: "Tri décroissant" };
const PAGE_LABELS = { first: "Première page", previous: "Page précédente", next: "Page suivante", last: "Dernière page" } as const;

/**
 * mantine-datatable with French defaults for every string it renders on its own: the empty message, the
 * screen-reader labels of sorting, selection and pagination, and the pagination text. Import tables from
 * here, never from "mantine-datatable" (enforced by tests/ui-locale.test.ts).
 */
export function DataTable<T>(props: DataTableProps<T>) {
  const empty = !props.records?.length;
  const { allRecordsSelectionCheckboxProps, getRecordSelectionCheckboxProps, getPaginationControlProps } = props;
  const localized = {
    paginationText: ({ from, to, totalRecords }: { from: number; to: number; totalRecords: number }) => `${from}–${to} sur ${totalRecords}`,
    recordsPerPageLabel: "Lignes par page",
    ...props,
    // The library keeps its empty state in the DOM (only faded out), so screen readers would announce
    // « Aucune … » above a full table: render the text only while the table is actually empty.
    noRecordsText: empty ? (props.noRecordsText ?? DEFAULT_NO_RECORDS_TEXT) : "",
    sortLabels: { ...SORT_LABELS, ...props.sortLabels },
    allRecordsSelectionCheckboxProps: { "aria-label": "Tout sélectionner", ...allRecordsSelectionCheckboxProps },
    getRecordSelectionCheckboxProps: (record: T, index: number) => ({
      "aria-label": `Sélectionner la ligne ${index + 1}`,
      ...getRecordSelectionCheckboxProps?.(record, index),
    }),
    getPaginationControlProps: (control: keyof typeof PAGE_LABELS) => ({ "aria-label": PAGE_LABELS[control], ...getPaginationControlProps?.(control) }),
  };
  // DataTableProps is a union that forbids selection and pagination props on tables without those
  // features; the library ignores them there, so passing the localized defaults everywhere is safe.
  return <MantineDataTable<T> {...(localized as unknown as DataTableProps<T>)} />;
}
