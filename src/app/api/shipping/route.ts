import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/errors";
import { getShippingOptions } from "@/lib/pricing";
import { GHANA_REGIONS } from "@/lib/constants";
import { enforceRateLimit } from "@/lib/api-helpers";

const regionSchema = z.enum(GHANA_REGIONS);

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "shipping-options", 120, 60 * 1000);
    const region = new URL(request.url).searchParams.get("region") ?? "Greater Accra";
    const parsed = regionSchema.safeParse(region);
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a Ghana region." }, { status: 422 });
    }
    const options = await getShippingOptions(parsed.data);
    return NextResponse.json({ region: parsed.data, options });
  } catch (error) {
    return errorResponse(error);
  }
}
