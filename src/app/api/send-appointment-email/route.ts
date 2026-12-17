import { sendAppointmentConfirmationEmail } from "@/lib/services/appointment-email.service";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      userEmail,
      doctorName,
      appointmentDate,
      appointmentTime,
      appointmentType,
      duration,
      price,
    } = body;

    // validate required fields
    if (!userEmail || !doctorName || !appointmentDate || !appointmentTime) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { messageId } = await sendAppointmentConfirmationEmail(userEmail, {
      doctorName,
      appointmentDate,
      appointmentTime,
      appointmentType,
      duration,
      price,
    });

    return NextResponse.json(
      { message: "Email sent successfully", emailId: messageId },
      { status: 200 }
    );
  } catch (error) {
    console.error("Email sending error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
