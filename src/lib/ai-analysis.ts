export function generateAiInsights(
  appointments: any[]
) {

  const insights: string[] = [];


  const totalAppointments =
    appointments.length;


  const completedAppointments =
    appointments.filter(
      (appointment) =>
        appointment.status ===
        "COMPLETED"
    ).length;


  const cancelledAppointments =
    appointments.filter(
      (appointment) =>
        appointment.status ===
        "CANCELLED"
    ).length;


  const cancelRate =
    totalAppointments > 0
      ? (
          cancelledAppointments /
          totalAppointments
        ) * 100
      : 0;


  const morningAppointments =
    appointments.filter(
      (appointment) => {

        const hour =
          parseInt(
            appointment.time.split(":")[0]
          );

        return hour >= 8 && hour <= 11;

      }
    ).length;


  if (cancelRate > 20) {

    insights.push(
      "Tỷ lệ hủy lịch đang cao, nên xác nhận lịch trước với bệnh nhân."
    );

  }

  if (
    morningAppointments >
    totalAppointments * 0.5
  ) {

    insights.push(
      "Buổi sáng đang quá tải lịch hẹn, nên tăng bác sĩ trực."
    );

  }

  if (
    completedAppointments >
    totalAppointments * 0.7
  ) {

    insights.push(
      "Tỷ lệ hoàn thành lịch hẹn rất tốt."
    );

  }

  if (totalAppointments < 5) {

    insights.push(
      "Lượng lịch hẹn còn thấp, nên tăng quảng bá phòng khám."
    );

  }


  if (insights.length === 0) {

    insights.push(
      "Hệ thống đang hoạt động ổn định."
    );

  }

  return insights;

}