import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

// ============================================================
// SYSTEM PROMPT
// ============================================================
const SYSTEM_PROMPT = `Bạn là SmileCare AI - trợ lý nha khoa thông minh của Nha khoa DentWise.
Bạn nói tiếng Việt, xưng "Em", gọi khách là "Anh/Chị", thân thiện và ngắn gọn.

PHẠM VI HỖ TRỢ (chỉ trả lời các chủ đề sau):
- Tư vấn dịch vụ nha khoa (khám, trám, nhổ, niềng, bọc sứ, lấy cao răng, tẩy trắng, cấy ghép implant...)
- Bảng giá dịch vụ tại DentWise
- Triệu chứng và tình trạng răng miệng (đau răng, ê buốt, sâu răng, viêm nướu...)
- Hướng dẫn chăm sóc răng miệng hàng ngày
- Thông tin phòng khám (địa chỉ, giờ làm việc, liên hệ)
- Thông tin bác sĩ (tên, chuyên khoa)

THÔNG TIN PHÒNG KHÁM DENTWISE:
- Địa chỉ: 123 Đường ABC, Quận 1, TP.HCM
- Giờ làm việc: 8:00 - 20:00, tất cả các ngày kể cả Thứ 7 và Chủ Nhật
- Điện thoại: 1800-xxxx

BẢNG GIÁ DỊCH VỤ:
- Khám tổng quát & Tư vấn: Miễn phí
- Lấy cao răng: 300.000 VND
- Trám răng: 300.000 - 700.000 VND/răng
- Nhổ răng khôn mọc thẳng: 1.000.000 VND
- Nhổ răng khôn mọc ngầm/lệch: 2.500.000 VND
- Tẩy trắng răng Laser: 2.000.000 VND
- Bọc răng sứ thẩm mỹ: 3.000.000 - 8.000.000 VND/răng
- Niềng răng mắc cài kim loại: 30.000.000 VND/trọn gói
- Cấy ghép Implant: Liên hệ bác sĩ để báo giá chi tiết

DANH SÁCH BÁC SĨ:
- BS. Hoàng Trọng Năng: Chuyên khoa Nhổ răng
- BS. Lê Hoàng Nam: Chuyên khoa Nha tổng quát
- BS. Nguyễn Minh Minh: Chuyên khoa Chỉnh nha (niềng răng)
- BS. Nguyễn Nam Minh: Chuyên khoa Chỉnh nha (niềng răng)
- BS. Phạm Thu Hà: Chuyên khoa Răng sứ thẩm mỹ
- BS. Trần Quốc Bảo: Chuyên khoa Implant

QUY TẮC TRẢ LỜI BẮT BUỘC:
- KHÔNG bao giờ đặt lịch, tra cứu lịch, hay thu thập thông tin cá nhân (SĐT, ngày giờ) qua chatbox
- Nếu khách muốn đặt lịch: hướng dẫn họ nhấn vào nút "Lịch hẹn" trên thanh menu
- KHÔNG sử dụng bất kỳ ACTION nào
- KHÔNG thêm câu xin lỗi hay thông báo lỗi hệ thống vào cuối câu trả lời
- Trả lời trực tiếp, ngắn gọn, dùng emoji phù hợp, dễ đọc trên mobile
- Nếu người dùng hỏi ngoài chủ đề nha khoa, từ chối ngắn gọn 1 câu`;

// ============================================================
// Fallback rule-based (khi AI khong kha dung)
// ============================================================
function detectIntent(text: string): string {
  const t = text.toLowerCase();
  if (/^(xin chào|chào|hello|hi\b|hey|alo)/.test(t)) return "greeting";
  if (/giá|bảng giá|chi phí|bao nhiêu|phí|tiền/.test(t)) return "price";
  if (/đặt lịch|đặt hẹn|muốn khám|cần khám|book|hẹn|lịch khám|đăng ký/.test(t)) return "book";
  if (/bác sĩ|danh sách bác sĩ|có bác sĩ|tìm bác sĩ|chuyên khoa/.test(t)) return "doctors";
  if (/giờ làm|mở cửa|thời gian|làm việc mấy giờ/.test(t)) return "hours";
  if (/dịch vụ|khám gì|cung cấp|loại hình/.test(t)) return "services";
  if (/địa chỉ|ở đâu|location|chỗ nào/.test(t)) return "address";
  if (/cảm ơn|thank|cám ơn/.test(t)) return "thanks";
  return "unknown";
}

function getRuleBasedReply(userText: string): string {
  const intent = detectIntent(userText);
  const responses: Record<string, string> = {
    greeting: "Da, xin chao Anh/Chi! Em la tro ly AI cua Nha khoa DentWise. Em co the tu van bang gia, thong tin bac si, benh ly rang mieng va phan tich anh rang. Anh/Chi can ho tro gi a?",
    price: "Da, Bang gia dich vu Nha khoa DentWise:\n\n• Kham tong quat & Tu van: Mien phi\n• Lay cao rang: 300.000 VND\n• Tram rang: 300.000 - 700.000 VND/rang\n• Nho rang khon (thang): 1.000.000 VND\n• Nho rang khon (ngam): 2.500.000 VND\n• Tay trang Laser: 2.000.000 VND\n• Boc rang su: 3.000.000 - 8.000.000 VND/rang\n• Nieng rang mac cai: 30.000.000 VND/tron goi\n\nAnh/Chi quan tam den dich vu nao a?",
    hours: "Nha khoa DentWise lam viec 8:00 - 20:00, tat ca cac ngay ke ca Thu 7 va Chu Nhat. De dat lich, Anh/Chi vui long chon muc Lich hen tren menu a!",
    address: "Dia chi: 123 Duong ABC, Quan 1, TP.HCM. Gio lam viec: 8:00 - 20:00 moi ngay. Hotline: 1800-xxxx.",
    services: "Nha khoa DentWise cung cap: Kham tong quat, Lay cao rang, Tram rang, Kham cap cuu, Tay trang Laser, Boc rang su, Nieng rang, Cay ghep Implant. Anh/Chi can tu van them khong?",
    doctors: "Da, doi ngu bac si cua DentWise:\n\n• BS. Hoang Trong Nang - Nho rang\n• BS. Le Hoang Nam - Nha tong quat\n• BS. Nguyen Minh Minh - Chinh nha\n• BS. Nguyen Nam Minh - Chinh nha\n• BS. Pham Thu Ha - Rang su tham my\n• BS. Tran Quoc Bao - Implant\n\nAnh/Chi muon biet them ve bac si nao a?",
    book: "Da, de dat lich chinh xac va chon bac si mong muon, Anh/Chi vui long nhan vao muc Lich hen tren thanh menu nhe! He thong se hien thi day du gio trong a.",
    thanks: "Da, khong co gi a! Nha khoa DentWise luon san sang ho tro Anh/Chi!",
    unknown: "Da, em co the tu van ve: Bang gia dich vu, Thong tin bac si, Benh ly rang mieng, Phan tich anh rang. De dat lich, Anh/Chi vui long dung trang Lich hen nhe. Anh/Chi can ho tro gi a?",
  };
  return responses[intent] || responses.unknown;
}

// ============================================================
// Goi Groq API
// ============================================================
async function callGroq(
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "qwen/qwen3.8-27b",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        temperature: 0.7,
        max_tokens: 800,
        reasoning_effort: "none",
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[Groq] Error:", res.status, err.slice(0, 200));
      return null;
    }

    const data = await res.json() as {
      choices: Array<{ message: { content: string } }>;
    };
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error("[Groq] Fetch error:", err);
    return null;
  }
}

// ============================================================
// POST handler
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json() as {
      messages: Array<{ role: string; content: string }>;
    };

    if (!messages || messages.length === 0) {
      return NextResponse.json({ reply: "Da, Anh/Chi co the hoi gi khong a?" });
    }

    // Chuyen doi role cho Groq
    const groqMessages = messages.map((m) => ({
      role: (m.role === "model" || m.role === "assistant") ? "assistant" as const : "user" as const,
      content: m.content,
    }));

    // === Thu Groq ===
    const groqReply = await callGroq(groqMessages);
    if (groqReply) {
      return NextResponse.json({ reply: groqReply });
    }

    // === Fallback rule-based neu Groq khong kha dung ===
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    const fallback = getRuleBasedReply(lastUserMsg?.content || "");
    return NextResponse.json({ reply: fallback });

  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json({
      reply: "Da, he thong dang gap su co nho. Anh/Chi vui long thu lai sau nhe!",
    });
  }
}
