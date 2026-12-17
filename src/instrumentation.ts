export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" &&
      process.env.NEXT_PHASE !== "phase-production-build") {
    const { startAppointmentReminderScheduler } =
      await import("@/lib/services/appointment-reminder.service");
    startAppointmentReminderScheduler();
    const { startPaymentExpirationScheduler } =
      await import("@/lib/services/payment-expiration.service");
    startPaymentExpirationScheduler();
  }
}
