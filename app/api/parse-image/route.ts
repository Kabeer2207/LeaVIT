import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse } from "next/server";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const CALENDAR_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description: "Semester or calendar title, e.g. Winter 2026-27",
    },
    start_date: {
      type: Type.STRING,
      description: "First instructional day in YYYY-MM-DD format",
    },
    cutoff_date: {
      type: Type.STRING,
      description:
        "Exam cutoff date or last instructional day in YYYY-MM-DD format",
    },
    exam_cutoffs: {
      type: Type.OBJECT,
      properties: {
        cat1: {
          type: Type.STRING,
          description: "Day before CAT-1 starts in YYYY-MM-DD",
        },
        cat2: {
          type: Type.STRING,
          description: "Day before CAT-2 starts in YYYY-MM-DD",
        },
        tee: {
          type: Type.STRING,
          description: "Last instructional day before TEE in YYYY-MM-DD",
        },
      },
    },
    holidays: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          date: { type: Type.STRING, description: "YYYY-MM-DD" },
          name: { type: Type.STRING },
          isSectional: { type: Type.BOOLEAN },
        },
        required: ["date", "name", "isSectional"],
      },
    },
    non_instructional_ranges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          start: { type: Type.STRING, description: "YYYY-MM-DD" },
          end: { type: Type.STRING, description: "YYYY-MM-DD" },
          name: { type: Type.STRING },
        },
        required: ["start", "end", "name"],
      },
    },
    day_order_overrides: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          date: { type: Type.STRING, description: "YYYY-MM-DD" },
          follows: {
            type: Type.STRING,
            description: "One of Mon, Tue, Wed, Thu, Fri",
          },
          reason: { type: Type.STRING },
        },
        required: ["date", "follows", "reason"],
      },
    },
  },
  required: [
    "start_date",
    "cutoff_date",
    "holidays",
    "non_instructional_ranges",
    "day_order_overrides",
  ],
};

const TIMETABLE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    subjects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          code: { type: Type.STRING, description: "Course code e.g. CSA3006" },
          name: {
            type: Type.STRING,
            description: "Short subject name (fallback to code if not shown)",
          },
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
              description: "Mon | Tue | Wed | Thu | Fri",
            },
          },
          slots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.STRING },
                startTime: { type: Type.STRING, description: "HH:MM 24h" },
                endTime: { type: Type.STRING, description: "HH:MM 24h" },
                slotCode: { type: Type.STRING },
                room: { type: Type.STRING },
              },
              required: ["day"],
            },
          },
        },
        required: ["code", "name", "days"],
      },
    },
  },
  required: ["subjects"],
};

export async function POST(request: Request) {
  try {
    if (isSupabaseServerConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: "Authentication required to parse screenshots." },
          { status: 401 }
        );
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured on the server. Add it to .env.local or use CSV/manual entry.",
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const mode = formData.get("mode");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing uploaded file." },
        { status: 400 }
      );
    }

    if (mode !== "calendar" && mode !== "timetable") {
      return NextResponse.json(
        { error: 'Invalid mode. Expected "calendar" or "timetable".' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = file.type || "image/png";

    const ai = new GoogleGenAI({ apiKey });

    const prompt =
      mode === "calendar"
        ? `Extract the academic calendar into structured JSON.
Rules:
- Use YYYY-MM-DD for all dates.
- "start_date" is the First Instructional Day.
- "cutoff_date" is the day before CAT-2 or the Last Instructional Day.
- Put CAT-1, CAT-2, and multi-day breaks (like Pongal Break) into "non_instructional_ranges".
- Put single-day holidays into "holidays", setting "isSectional": true when labeled "Sectional Holiday".
- Put Remote Learning Saturdays or compensatory day-order days into "day_order_overrides" with "follows" as one of Mon, Tue, Wed, Thu, Fri.`
        : `Extract the student's enrolled subjects from this VTOP weekly timetable screenshot or course list.
Rules:
- Look closely at the highlighted/colored active course cells in the MON–FRI grid (ignore empty slot-only cells like A11, B21, SAT slots).
- Cells often look like "B11-CSA4008-LTP-AB02-019" where "B11" is slotCode, "CSA4008" is course code, and "AB02-019" is room.
- Group all occurrences of the same course code into a single subject entry.
- Extract "days" as a deduplicated subset of ["Mon", "Tue", "Wed", "Thu", "Fri"].
- Extract "slots" with each day's column header startTime & endTime in 24h HH:MM format (e.g. "08:30", "10:05", "14:50", "18:00"), plus slotCode and room if visible.
- If the full subject name isn't shown in the grid, set "name" to the course code so the user can rename it in review.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: mode === "calendar" ? CALENDAR_SCHEMA : TIMETABLE_SCHEMA,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText);
    return NextResponse.json({ mode, data: parsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
