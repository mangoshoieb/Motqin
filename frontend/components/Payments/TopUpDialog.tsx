"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CreditCard, ExternalLink, Loader2, RotateCcw, Smartphone, Store, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import { getApiErrorMessage } from "@/app/lib/api-error";
import { formatEgp, formatMoney } from "@/app/lib/payments";
import { formatMoment, momentMs } from "@/app/lib/date";
import { RECHARGE_MIN, RECHARGE_PRESETS } from "@/app/constants/payment.constants";
import { useRecharge, useStartRecharge } from "@/app/hooks/usePayments";
import type { RechargeMethod } from "@/app/types/payment.types";
import { Modal, inputClass, primaryButton, secondaryButton } from "@/components/TrackingTables/ui";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

// How long a checkout stays open: an hour for card / mobile wallet, 48 hours
// for a Fawry reference.
const CHECKOUT_LIFETIME_MS = 60 * 60_000;
const KIOSK_LIFETIME_MS = 48 * 60 * 60_000;

type Choice = "online" | RechargeMethod;

// Up to two decimals, Arabic digits accepted.
const parseAmount = (text: string) => {
  const normalized = text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[٫,]/g, ".").trim(); // i18n-ok
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized);
};

// Topping up the wallet through Paymob. Paymob's page opens in a new tab and
// does the card / mobile-wallet form (or gives the Fawry reference); this dialog only learns the outcome by
// asking the server, since money arrives through Paymob's callback.
export function TopUpDialog({
  initialAmount,
  onClose,
  onPaid,
}: {
  initialAmount?: number;
  onClose: () => void;
  onPaid?: () => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(initialAmount && initialAmount >= RECHARGE_MIN ? String(initialAmount) : "100");
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice>("online");
  const [checkout, setCheckout] = useState<{
    reference: string;
    url: string;
    startedAt: number;
    expiresAt: string;
    kiosk: boolean;
  } | null>(null);
  const popupRef = useRef<Window | null>(null);
  const reported = useRef(false);
  const start = useStartRecharge();
  const { data: recharge, refetch, isFetching, dataUpdatedAt } = useRecharge(
    checkout?.reference ?? null,
    checkout?.startedAt ?? 0,
  );
  // Still pending a minute after it started: the money comes when confirmed.
  const waitedLong = !!checkout && dataUpdatedAt - checkout.startedAt > 60_000;

  const amount = parseAmount(text);
  const valid = amount !== null && amount >= RECHARGE_MIN;

  const begin = async () => {
    if (!valid || start.isPending) return;
    setError(null);
    // Opened now, inside the click, so the browser doesn't block it; it's
    // pointed at Paymob once the server answers.
    const popup = window.open("", "_blank");
    if (popup) popup.opener = null;
    try {
      const kiosk = choice === "kiosk";
      const result = await start.mutateAsync({ amount: amount!, method: kiosk ? "kiosk" : undefined });
      if (popup) popup.location.href = result.redirectUrl;
      popupRef.current = popup;
      reported.current = false;
      const startedAt = (momentMs(result.expiresAt) ?? NaN) - (kiosk ? KIOSK_LIFETIME_MS : CHECKOUT_LIFETIME_MS);
      setCheckout({ reference: result.reference, url: result.redirectUrl, startedAt, expiresAt: result.expiresAt, kiosk });
    } catch (err) {
      popup?.close();
      setError(getApiErrorMessage(err));
    }
  };

  const status = recharge?.status ?? (checkout ? "Pending" : null);

  // Once the money is in: say how much actually arrived, and move on.
  useEffect(() => {
    if (recharge?.status !== "Succeeded" || reported.current) return;
    reported.current = true;
    popupRef.current?.close();
    toastSuccess(
      `تم شحن محفظتك بمبلغ ${formatEgp(recharge.receivedAmount ?? recharge.requestedAmount)}`, // i18n-ok
      `Your wallet was topped up with ${formatEgp(recharge.receivedAmount ?? recharge.requestedAmount)}`,
    );
    onPaid?.();
  }, [recharge, onPaid]);

  const retry = () => {
    setCheckout(null);
    setError(null);
  };

  if (checkout) {
    return (
      <Modal title={t("شحن المحفظة", "Top up the wallet")} onClose={onClose}>
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          {status === "Succeeded" ? (
            <>
              <CheckCircle2 size={52} className="text-emerald-500 dark:text-emerald-400" />
              <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {t(
                  `تم شحن محفظتك بمبلغ ${formatEgp(recharge?.receivedAmount ?? recharge?.requestedAmount ?? 0)}`,
                  `Your wallet was topped up with ${formatEgp(recharge?.receivedAmount ?? recharge?.requestedAmount ?? 0)}`,
                )}
              </p>
              <button type="button" onClick={onClose} className={cn(primaryButton, "mt-2 w-full")}>
                {t("تم", "Done")}
              </button>
            </>
          ) : status === "Failed" || status === "Expired" ? (
            <>
              <XCircle size={52} className="text-rose-500 dark:text-rose-400" />
              <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {status === "Failed" ? t("لم تتم عملية الدفع", "The payment didn't go through") : t("انتهت مهلة الدفع", "The payment timed out")}
              </p>
              <p className="text-sm text-zinc-500">{t("لم يُخصم شيء من رصيدك. يمكنك المحاولة مرة أخرى.", "Nothing was taken from your balance. You can try again.")}</p>
              <button type="button" onClick={retry} className={cn(primaryButton, "mt-2 w-full")}>
                <RotateCcw size={16} /> {t("حاول مرة أخرى", "Try again")}
              </button>
            </>
          ) : (
            <>
              <Loader2 size={44} className="animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("جارٍ تأكيد الدفع…", "Confirming the payment…")}</p>
              <p className="max-w-sm text-sm leading-6 text-zinc-500">
                {checkout.kiosk
                  ? t(
                      `في صفحة Paymob اضغط "Generate reference number" واحتفظ بالرقم، ثم ادفع به نقدًا في أقرب منفذ قبل ${formatMoment(checkout.expiresAt)}. نضيف المبلغ لمحفظتك فور تأكيد الدفع.`,
                      `On the Paymob page press "Generate reference number" and keep the number, then pay it in cash at the nearest outlet before ${formatMoment(checkout.expiresAt)}. We add the amount to your wallet once the payment is confirmed.`,
                    )
                  : waitedLong
                  ? t("سنضيف المبلغ لمحفظتك فور تأكيده. يمكنك إغلاق هذه النافذة والرجوع لاحقًا.", "We'll add the amount to your wallet once it's confirmed. You can close this window and come back later.")
                  : t("أكمل الدفع في صفحة Paymob التي فُتحت في نافذة جديدة، ثم ارجع هنا. لا تعتمد على رسالة النجاح في صفحة الدفع، الرصيد يُضاف فقط بعد تأكيد Paymob.", "Finish paying on the Paymob page that opened in a new window, then come back here. Don't rely on the success message on the payment page; the balance is added only once Paymob confirms.")}
              </p>
              <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
                <a href={checkout.url} target="_blank" rel="noopener noreferrer" className={cn(secondaryButton, "flex-1")}>
                  <ExternalLink size={16} /> {t("فتح صفحة الدفع", "Open the payment page")}
                </a>
                <button type="button" onClick={() => void refetch()} disabled={isFetching} className={cn(secondaryButton, "flex-1")}>
                  {isFetching ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />} {t("تحقق الآن", "Check now")}
                </button>
              </div>
              <p className="text-xs text-zinc-400">
                {t(
                  'يمكنك إغلاق هذه النافذة؛ ستجد العملية في سجل المحفظة بحالة "جاري المعالجة".',
                  'You can close this window; you\'ll find the transaction in the wallet history as "Processing".',
                )}
              </p>
            </>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={t("شحن المحفظة", "Top up the wallet")}
      description={t("تُدفع الباقات من رصيد المحفظة.", "Plans are paid from the wallet balance.")}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={cn(secondaryButton, "flex-1")}>
            {t("إلغاء", "Cancel")}
          </button>
          <button type="button" onClick={() => void begin()} disabled={!valid || start.isPending} className={cn(primaryButton, "flex-1")}>
            {start.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
            {valid ? t(`متابعة للدفع · ${formatEgp(amount!)}`, `Continue to payment · ${formatEgp(amount!)}`) : t("متابعة للدفع", "Continue to payment")}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-4 gap-2">
          {RECHARGE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setText(String(preset))}
              className={cn(
                "rounded-xl border py-2.5 text-sm font-bold tabular-nums transition",
                amount === preset
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                  : "border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 dark:border-zinc-700 dark:text-zinc-200",
              )}
            >
              {formatMoney(preset)}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("المبلغ (ج.م)", "Amount (EGP)")}</span>
          <input
            dir="ltr"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void begin()}
            className={cn(inputClass, "text-center text-lg font-bold")}
          />
          {!valid && text.trim() !== "" && (
            <span className="text-xs text-rose-600 dark:text-rose-400">{t(`أقل مبلغ للشحن ${RECHARGE_MIN} ج.م، وبحد أقصى رقمين بعد العلامة العشرية.`, `The smallest top-up is EGP ${RECHARGE_MIN}, with at most two decimal places.`)}</span>
          )}
        </label>

        {/* Without a method Paymob's page offers the card and mobile wallets;
            "kiosk" gives a Fawry reference to pay in cash within 48 hours. */}
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("طريقة الدفع", "Payment method")}>
          {(
            [
              {
                id: "online",
                icons: [CreditCard, Smartphone],
                title: t("بطاقة أو محفظة موبايل", "Card or mobile wallet"),
                hint: t("فيزا، ماستركارد، فودافون كاش وغيرها", "Visa, Mastercard, Vodafone Cash and more"),
              },
              {
                id: "kiosk",
                icons: [Store],
                title: t("فوري", "Fawry"),
                hint: t("ادفع نقدًا في أقرب منفذ خلال 48 ساعة", "Pay in cash at an outlet within 48 hours"),
              },
            ] as const
          ).map((option) => {
            const selected = choice === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setChoice(option.id)}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border px-4 py-3 text-start transition",
                  selected
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-500/10"
                    : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600",
                )}
              >
                <span className="flex shrink-0 gap-1">
                  {option.icons.map((Icon, i) => (
                    <Icon key={i} size={20} className={selected ? "text-blue-600 dark:text-blue-400" : "text-zinc-500"} />
                  ))}
                </span>
                <span>
                  <span className="block text-sm font-bold text-zinc-900 dark:text-zinc-100">{option.title}</span>
                  <span className="block text-xs text-zinc-500">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        {choice === "online" && (
          <p className="-mt-3 text-xs text-zinc-500">{t("تختار البطاقة أو المحفظة في صفحة Paymob.", "You pick the card or wallet on the Paymob page.")}</p>
        )}

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </Modal>
  );
}
