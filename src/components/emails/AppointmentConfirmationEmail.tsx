import type { CSSProperties } from "react";
import {
  Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from "@react-email/components";

interface AppointmentConfirmationEmailProps {
  doctorName: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentType: string;
  duration: string;
  price: string;
  patientName?: string;
  appointmentId?: string;
  depositPaid?: string;
  variant?: "confirmation" | "reminder";
}

export default function AppointmentConfirmationEmail({
  doctorName, appointmentDate, appointmentTime, appointmentType, duration,
  price, patientName, appointmentId, depositPaid, variant = "confirmation",
}: AppointmentConfirmationEmailProps) {
  const isReminder = variant === "reminder";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const appointmentsUrl = appUrl && /^https?:\/\//i.test(appUrl)
    ? new URL("/appointments", appUrl).toString()
    : null;

  return (
    <Html lang="vi">
      <Head />
      <Preview>
        {isReminder ? "Nhắc lịch khám sắp tới" : "Lịch khám đã được xác nhận"}
        {" · "}{appointmentTime}, ngày {appointmentDate}.
      </Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Text style={brand}>SmileCare</Text>
            <Text style={tagline}>Chăm sóc nụ cười của bạn</Text>
          </Section>
          <Section style={content}>
            <Heading style={title}>
              {isReminder ? "Sắp đến lịch khám của bạn" : "Lịch khám đã được xác nhận"}
            </Heading>
            <Text style={paragraph}>
              Xin chào {patientName || "bạn"},
            </Text>
            <Text style={paragraph}>
              {isReminder
                ? "SmileCare xin nhắc bạn về buổi khám sắp tới. Vui lòng kiểm tra thời gian và chuẩn bị để đến đúng hẹn."
                : depositPaid
                ? "SmileCare đã ghi nhận tiền đặt cọc và xác nhận lịch khám của bạn."
                : "SmileCare đã xác nhận lịch khám của bạn."}
              {" "}Thông tin buổi hẹn được ghi bên dưới.
            </Text>

            <Section style={timeCard}>
              <Text style={label}>THỜI GIAN KHÁM</Text>
              <Text style={time}>{appointmentTime}</Text>
              <Text style={date}>Ngày {appointmentDate} · Giờ Việt Nam (UTC+7)</Text>
            </Section>

            <Section style={details}>
              {appointmentId && (
                <>
                  <Text style={label}>Mã lịch hẹn</Text>
                  <Text style={{ ...value, wordBreak: "break-all" }}>{appointmentId}</Text>
                </>
              )}
              {patientName && (
                <>
                  <Text style={label}>Bệnh nhân</Text>
                  <Text style={value}>{patientName}</Text>
                </>
              )}
              <Text style={label}>Bác sĩ</Text>
              <Text style={value}>{doctorName}</Text>
              <Text style={label}>Dịch vụ</Text>
              <Text style={value}>{appointmentType}</Text>
              <Text style={label}>Thời lượng dự kiến</Text>
              <Text style={value}>{duration}</Text>
              <Hr style={divider} />
              <Text style={label}>Giá dịch vụ</Text>
              <Text style={value}>{price}</Text>
              {depositPaid && (
                <>
                  <Text style={label}>Tiền đặt cọc đã nhận</Text>
                  <Text style={{ ...value, color: "#047857" }}>{depositPaid}</Text>
                </>
              )}
            </Section>

            <Text style={paragraph}>
              Vui lòng đến trước giờ hẹn 15 phút để chuẩn bị cho buổi khám.
              Nếu cần hỗ trợ thay đổi lịch, hãy liên hệ phòng khám.
            </Text>
            {appointmentsUrl && (
              <Section style={buttonSection}>
                <Button href={appointmentsUrl} style={button}>Xem lịch hẹn của bạn</Button>
              </Section>
            )}
            <Text style={paragraph}>
              Cảm ơn bạn đã tin tưởng SmileCare.<br />
              Hẹn gặp bạn tại buổi khám!
            </Text>
            <Hr style={divider} />
            <Text style={footer}>
              Email được gửi tự động để {isReminder ? "nhắc bạn về" : "xác nhận"} lịch hẹn tại SmileCare.
              Bạn có thể theo dõi trạng thái lịch hẹn trong tài khoản của mình.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const body: CSSProperties = {
  backgroundColor: "#f1f5f9", margin: 0, padding: "24px 12px",
  fontFamily: 'Arial, "Helvetica Neue", sans-serif', color: "#0f172a",
};
const container: CSSProperties = {
  maxWidth: "600px", width: "100%", margin: "0 auto",
  backgroundColor: "#ffffff", borderRadius: "16px", overflow: "hidden",
};
const header: CSSProperties = { backgroundColor: "#1d4ed8", padding: "28px 24px" };
const brand: CSSProperties = { margin: 0, fontSize: "28px", lineHeight: "36px", fontWeight: 700, color: "#ffffff" };
const tagline: CSSProperties = { margin: "4px 0 0", color: "#dbeafe", fontSize: "14px", lineHeight: "22px" };
const content: CSSProperties = { padding: "28px 24px" };
const title: CSSProperties = { margin: "0 0 20px", fontSize: "24px", lineHeight: "32px", color: "#0f172a" };
const paragraph: CSSProperties = { fontSize: "15px", lineHeight: "25px", margin: "16px 0", color: "#334155" };
const timeCard: CSSProperties = { backgroundColor: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "12px", padding: "20px", margin: "24px 0" };
const time: CSSProperties = { margin: "8px 0", fontSize: "36px", lineHeight: "44px", fontWeight: 700, color: "#1d4ed8" };
const date: CSSProperties = { margin: 0, fontSize: "14px", lineHeight: "22px", color: "#1e40af" };
const details: CSSProperties = { padding: "4px 0" };
const label: CSSProperties = { margin: "12px 0 4px", fontSize: "12px", lineHeight: "18px", color: "#64748b" };
const value: CSSProperties = { margin: "0 0 12px", fontSize: "15px", lineHeight: "24px", fontWeight: 600, color: "#0f172a" };
const divider: CSSProperties = { borderColor: "#e2e8f0", margin: "20px 0" };
const buttonSection: CSSProperties = { textAlign: "center", margin: "24px 0" };
const button: CSSProperties = { backgroundColor: "#1d4ed8", color: "#ffffff", fontSize: "15px", fontWeight: 600, padding: "14px 22px", borderRadius: "8px", textDecoration: "none" };
const footer: CSSProperties = { margin: 0, color: "#64748b", fontSize: "12px", lineHeight: "20px" };
