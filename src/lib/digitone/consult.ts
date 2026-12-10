import { createServerFn } from "@tanstack/react-start";

export type ConsultInput = {
  role: string;
  genre: string;
  characters: string[];
  current: string;
};

export const consultPatch = createServerFn({ method: "POST" })
  .validator((input: ConsultInput) => input)
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "The sound researcher is not available in this session. The built-in FM recipes still work." };

    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.7,
        max_tokens: 700,
        messages: [
          {
            role: "system",
            content:
              "You are an Elektron Digitone MK1 FM sound designer. Reply with JSON only. The Digitone is 4 operators: C is always a carrier, A is the flexible modulator (ratios include quarters), B1 and B2 share one ratio encoder like clock hands and one envelope. Feedback near 35 is a saw; higher is noise. Harmonics are bipolar: negative reshapes C, positive reshapes A and B1, range about -26 to 26. Detune is gentle under 64 and harsh above. Mix -64 is output X, +63 is output Y. Eight algorithms. Filter types: OFF, 2-pole LP, 2-pole HP, 4-pole LP, plus a base-width filter (base 0 and width 127 is open). Operator envelopes are attack, decay, end-level, not a full ADSR. B level is a macro: B2 rises first, B1 joins after about 43. FM kicks use LFO exponential, ONE mode, negative depth, destination pitch. Do not invent parameters the machine does not have.",
          },
          {
            role: "user",
            content: `Design one Digitone patch for a ${data.role} in a ${data.genre} context. Character: ${data.characters.join(", ") || "none"}. Current notes: ${data.current.slice(0, 500)}
Return JSON with keys: name, advice (4 short sentences, specific ratios and why), algo (0-7), ratioC (one of 0.25,0.5,0.75,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16), ratioA (number 0.25-16), b1, b2 (same ratio set as C), feedback (0-120), harm (-26 to 26), detune (0-127), mix (-64 to 63), aLev, aDec, aEnd, bLev, bDec, fltFreq, fltReso, fltType (OFF|LP2|HP2|LP4), fltEnv (-64 to 63), drive, ampAtk, ampDec, ampSus, ampRel, chorus, delay, reverb. All numbers.`,
          },
        ],
      }),
    });
    if (!res.ok) return { ok: false as const, error: `The researcher returned ${res.status}. The local recipe was left in place.` };
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content ?? "";
    return { ok: true as const, text };
  });
