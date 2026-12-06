"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { trackingTableService as api } from "@/app/services/tracking-table.service";
import { REPORT_POLL_MS } from "@/app/constants/tracking-table.constants";
import {
  CoreField,
  ImportOptions,
  RowQuery,
  RowQueryResult,
  SaveAssistantBody,
  SaveColumnBody,
  SaveRowBody,
  TrackingRow,
} from "@/app/types/tracking-table.types";
import { getApiErrorStatus, toastApiError } from "@/app/lib/api-error";
import { NAME_FIELD_CODES, apiErrorCode } from "@/app/lib/tracking-table";
import { tx } from "@/app/lib/i18n";

// Name errors show under the name field in the form; anything else is a toast.
const toastUnlessNameError = (label: string) => (error: unknown) => {
  if (!NAME_FIELD_CODES.includes(apiErrorCode(error) ?? "")) toastApiError(label, error);
};

export const TRACKING_KEYS = {
  all: ["tracking-tables"] as const,
  list: ["tracking-tables", "list"] as const,
  table: (groupId: string) => ["tracking-tables", "table", groupId] as const,
  rows: (groupId: string) => ["tracking-tables", "table", groupId, "rows"] as const,
  rowsQuery: (groupId: string, query: RowQuery) =>
    ["tracking-tables", "table", groupId, "rows", query] as const,
  templates: ["tracking-tables", "templates"] as const,
  reports: ["tracking-tables", "reports"] as const,
  report: (batchId: string) => ["tracking-tables", "reports", batchId] as const,
  assistants: ["tracking-tables", "assistants"] as const,
  assisting: ["tracking-tables", "assisting"] as const,
};

// Every cached page of a table's rows, edited in place so a change shows at
// once (the server's answer replaces it a moment later).
const patchRowPages = (
  queryClient: QueryClient,
  groupId: string,
  patch: (data: RowQueryResult) => RowQueryResult,
) =>
  queryClient.setQueriesData<RowQueryResult>({ queryKey: TRACKING_KEYS.rows(groupId) }, (data) =>
    data ? patch(data) : data,
  );

const replaceRow = (data: RowQueryResult, row: TrackingRow): RowQueryResult => ({
  ...data,
  rows: {
    ...data.rows,
    items: data.rows.items.map((item) => (item.id === row.id ? row : item)),
  },
});

// --- Tables ----------------------------------------------------------------

export const useTrackingTables = () =>
  useQuery({ queryKey: TRACKING_KEYS.list, queryFn: () => api.listTables(false) });

// forTeacherId: an assistant creating the table for that teacher.
export const useCreateTable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupName, forTeacherId }: { groupName: string; forTeacherId?: string }) =>
      api.createTable(groupName, forTeacherId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list }),
    onError: toastUnlessNameError(tx("تعذر إنشاء الجدول", "Couldn't create the table")),
  });
};

export const useRenameTable = (groupId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupName: string) => api.renameTable(groupId, groupName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.all }),
    onError: toastUnlessNameError(tx("تعذر تغيير اسم الجدول", "Couldn't rename the table")),
  });
};

export const useDeleteTable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteTable,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list }),
    onError: (error) => toastApiError(tx("تعذر حذف الجدول", "Couldn't delete the table"), error),
  });
};

export const useRestoreTable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.restoreTable,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list }),
    onError: (error) => toastApiError(tx("تعذر استرجاع الجدول", "Couldn't restore the table"), error),
  });
};

// --- Rows (the grid) ---------------------------------------------------------

// The grid: header row + one page of students. The previous page stays on
// screen while a new search/filter/sort loads.
// GET /{groupId} — the name and columns, without rows (the performance
// report's exam picker). Under the table's key, so column edits refresh it.
export const useTableHeader = (groupId: string) =>
  useQuery({
    queryKey: [...TRACKING_KEYS.table(groupId), "header"],
    queryFn: () => api.getTable(groupId),
    enabled: !!groupId,
  });

export const useTableRows = (groupId: string, query: RowQuery) =>
  useQuery({
    queryKey: TRACKING_KEYS.rowsQuery(groupId, query),
    queryFn: () => api.queryRows(groupId, query),
    placeholderData: keepPreviousData,
    enabled: !!groupId,
  });

const useInvalidateTable = (groupId: string) => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.table(groupId) }),
      queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list }),
    ]);
};

export const useAddRow = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (body: SaveRowBody) => api.addRow(groupId, body),
    onSuccess: invalidate,
    onError: (error) => toastApiError(tx("تعذر إضافة المتعلم", "Couldn't add the learner"), error),
  });
};

// A cell edit: shown at once, rolled back if the server refuses it.
export const useUpdateRow = (groupId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ row, body }: { row: TrackingRow; body: SaveRowBody }) =>
      api.updateRow(groupId, row.id, body),
    onMutate: async ({ row, body }) => {
      await queryClient.cancelQueries({ queryKey: TRACKING_KEYS.rows(groupId) });
      const snapshot = queryClient.getQueriesData<RowQueryResult>({
        queryKey: TRACKING_KEYS.rows(groupId),
      });
      const { values, ...fields } = body;
      patchRowPages(queryClient, groupId, (data) =>
        replaceRow(data, { ...row, ...fields, values: { ...row.values, ...values } }),
      );
      return { snapshot };
    },
    onError: (error, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toastApiError(tx("تعذر حفظ التعديل", "Couldn't save the change"), error);
      // Someone else changed this student: show their version.
      if (apiErrorCode(error) === "edited_elsewhere") {
        void queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.rows(groupId) });
      }
    },
    onSuccess: (saved) => {
      if (saved && typeof saved === "object" && "id" in saved) {
        patchRowPages(queryClient, groupId, (data) => replaceRow(data, saved));
      }
    },
  });
};

export const useDeleteRows = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (rowIds: number[]) => Promise.all(rowIds.map((id) => api.deleteRow(groupId, id))),
    onSettled: invalidate,
    onError: (error) => toastApiError(tx("تعذر حذف المتعلم", "Couldn't delete the learner"), error),
  });
};

export const useRestoreRows = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (rowIds: number[]) => Promise.all(rowIds.map((id) => api.restoreRow(groupId, id))),
    onSettled: invalidate,
    onError: (error) => toastApiError(tx("تعذر استرجاع المتعلم", "Couldn't restore the learner"), error),
  });
};

// Bulk "clear this column" for the ticked students: one PUT per row, with
// only that cell set to null.
export const useClearColumn = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: ({ rows, columnId }: { rows: TrackingRow[]; columnId: string }) =>
      Promise.all(
        rows.map((row) =>
          api.updateRow(groupId, row.id, {
            fullName: row.fullName,
            studentPhone: row.studentPhone,
            parentPhone: row.parentPhone,
            noParentMessages: row.noParentMessages,
            values: { [columnId]: null },
          }),
        ),
      ),
    onSettled: invalidate,
    onError: (error) => toastApiError(tx("تعذر مسح العمود", "Couldn't clear the column"), error),
  });
};

export const useSetCoreFields = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (body: Partial<Record<CoreField, string | null>>) =>
      api.setCoreFields(groupId, body),
    onSuccess: invalidate,
    onError: (error) => toastApiError(tx("تعذر حفظ الأعمدة الأساسية", "Couldn't save the core columns"), error),
  });
};

// --- Columns -----------------------------------------------------------------

// Errors are left to the column dialog: values_dont_fit needs its details.
export const useSaveColumn = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: ({ columnId, body }: { columnId?: string; body: SaveColumnBody }) =>
      columnId ? api.updateColumn(groupId, columnId, body) : api.addColumn(groupId, body),
    onSuccess: invalidate,
  });
};

export const useDeleteColumn = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (columnId: string) => api.deleteColumn(groupId, columnId),
    onSuccess: invalidate,
    onError: (error) => toastApiError(tx("تعذر حذف العمود", "Couldn't delete the column"), error),
  });
};

export const useRestoreColumn = (groupId: string) => {
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (columnId: string) => api.restoreColumn(groupId, columnId),
    onSuccess: invalidate,
    onError: (error) => toastApiError(tx("تعذر استرجاع العمود", "Couldn't restore the column"), error),
  });
};

// After a drag: the new order shows at once.
export const useReorderColumns = (groupId: string) => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateTable(groupId);
  return useMutation({
    mutationFn: (columnIds: string[]) => api.reorderColumns(groupId, columnIds),
    onMutate: (columnIds) => {
      patchRowPages(queryClient, groupId, (data) => {
        const byId = new Map(data.table.columns.map((c) => [c.id, c]));
        const columns = columnIds.flatMap((id) => byId.get(id) ?? []);
        return { ...data, table: { ...data.table, columns } };
      });
    },
    onSettled: invalidate,
    onError: (error) => toastApiError(tx("تعذر ترتيب الأعمدة", "Couldn't reorder the columns"), error),
  });
};

// --- Import / export -----------------------------------------------------------

// Errors are shown inside the import dialog, next to the file.
export const usePreviewImport = () => useMutation({ mutationFn: api.previewImport });

export const useImportTable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, groupName, options }: { file: File; groupName: string; options?: ImportOptions }) =>
      api.importTable(file, groupName, options),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list }),
  });
};

export const useExportTable = (groupId: string) =>
  useMutation({
    mutationFn: (query: RowQuery) => api.exportTable(groupId, query),
    onError: (error) => toastApiError(tx("تعذر تصدير الجدول", "Couldn't export the table"), error),
  });

// --- Reports -------------------------------------------------------------------

// An empty list means sending is off for this account.
export const useReportTemplates = () =>
  useQuery({
    queryKey: TRACKING_KEYS.templates,
    queryFn: api.listTemplates,
    staleTime: 5 * 60_000,
  });

export const usePrepareReport = (groupId: string) =>
  useMutation({
    mutationFn: (body: { templateKey: string; blanks: string[]; rowIds: number[] | null }) =>
      api.prepareReport(groupId, body),
  });

export const useAllowReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.allowReport,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.reports }),
  });
};

export const useStopReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.stopReport,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.reports }),
    onError: (error) => toastApiError(tx("تعذر إيقاف الإرسال", "Couldn't stop sending"), error),
  });
};

// One report's progress, re-read every few seconds while anything is still
// waiting or going out.
export const useReport = (batchId: string | null) =>
  useQuery({
    queryKey: TRACKING_KEYS.report(batchId ?? ""),
    queryFn: () => api.getReport(batchId!),
    enabled: !!batchId,
    refetchInterval: (query) => {
      const counts = query.state.data?.counts;
      return counts && (counts.queued ?? 0) + (counts.sending ?? 0) > 0 ? REPORT_POLL_MS : false;
    },
  });

// Sent reports and the ones prepared but never allowed, newest first.
export const useReports = () =>
  useQuery({
    queryKey: TRACKING_KEYS.reports,
    queryFn: async () => {
      const [sent, prepared] = await Promise.all([api.listReports(), api.listPreparedReports()]);
      const seen = new Set(sent.map((r) => r.batchId));
      return [...prepared.filter((r) => !seen.has(r.batchId)), ...sent];
    },
  });

// --- Performance -------------------------------------------------------------

// A mutation rather than a query: it's a POST the teacher runs on demand,
// with the exams they picked. Errors show inside the report page.
export const usePerformanceReport = (groupId: string) =>
  useMutation({
    mutationFn: ({ examColumnIds, rowIds }: { examColumnIds: string[]; rowIds?: number[] | null }) =>
      api.performance(groupId, examColumnIds, rowIds ?? null),
  });

// --- Assistants (the teacher's side) -----------------------------------------

export const useAssistants = (enabled = true) =>
  useQuery({ queryKey: TRACKING_KEYS.assistants, queryFn: api.listAssistants, enabled });

// Errors are shown in the assistant form, next to the field they're about.
export const useAddAssistant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveAssistantBody & { phoneNumber: string }) => api.addAssistant(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.assistants }),
  });
};

export const useUpdateAssistant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: SaveAssistantBody }) => api.updateAssistant(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.assistants }),
  });
};

export const useRemoveAssistant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.removeAssistant(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.assistants }),
    onError: (error) => toastApiError(tx("تعذر إزالة المساعد", "Couldn't remove the assistant"), error),
  });
};

// --- Teachers I assist (the assistant's side) --------------------------------

// Someone who assists nobody gets []. Older servers answer 404 — read as [].
export const useAssisting = (enabled = true) =>
  useQuery({
    queryKey: TRACKING_KEYS.assisting,
    queryFn: () => api.listAssisting().catch((error) => {
      if (getApiErrorStatus(error) === 404) return [];
      throw error;
    }),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

export const useLeaveTeacher = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.leaveTeacher(id),
    onSettled: () => {
      // That teacher's tables disappear from the list.
      void queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.assisting });
      void queryClient.invalidateQueries({ queryKey: TRACKING_KEYS.list });
    },
    onError: (error) => toastApiError(tx("تعذر إيقاف المساعدة", "Couldn't stop assisting"), error),
  });
};
