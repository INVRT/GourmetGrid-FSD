const { GoogleGenAI } = require("@google/genai");

async function enhance(payload, prompt = null, opts = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { error: "missing GEMINI_API_KEY" };

  const ai = new GoogleGenAI({ apiKey });
  const model = opts.model || "gemini-flash-lite-latest";

  const systemInstruction =
    opts.systemInstruction ||
    `You are a professional culinary documentation specialist, skilled at transforming basic recipe notes into precise, detailed, and professional cooking guides.`;

  const tools = opts.tools || [{ googleSearch: {} }];

  const contents = [
    {
      role: "user",
      parts: [
        {
          text:
            (prompt ? prompt + "\n\n" : "") + JSON.stringify(payload, null, 2),
        },
      ],
    },
  ];

  const config = {
    thinkingConfig: { thinkingBudget: -1 },
    tools,
    systemInstruction: [{ text: systemInstruction }],
  };

  try {
    const stream = await ai.models.generateContentStream({
      model,
      config,
      contents,
    });
    let out = "";
    for await (const chunk of stream) {
      if (chunk && chunk.text) out += chunk.text;
    }

    out = out.trim();
    // try strict parse
    try {
      return JSON.parse(out);
    } catch (e) {
      // try extract JSON substring
      const first = out.indexOf("{");
      const last = out.lastIndexOf("}");
      if (first !== -1 && last !== -1 && last > first) {
        try {
          return JSON.parse(out.substring(first, last + 1));
        } catch (err) {
          // fallthrough
        }
      }
      return { text: out };
    }
  } catch (err) {
    return { error: err.message || String(err) };
  }
}

async function suggest(payload, prompt = null, opts = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { error: "missing GEMINI_API_KEY" };

  const ai = new GoogleGenAI({ apiKey });
  const model = opts.model || "gemini-2.0-flash-lite";

  const systemInstruction =
    opts.systemInstruction || `You are an expert recipe suggestion AI.`;

  const config = {
    systemInstruction: [{ text: systemInstruction }],
    tools: opts.tools || [{ googleSearch: {} }],
  };

  const contents = [
    {
      role: "user",
      parts: [
        {
          text:
            (prompt ? prompt + "\n\n" : "") + JSON.stringify(payload, null, 2),
        },
      ],
    },
  ];

  try {
    const stream = await ai.models.generateContentStream({
      model,
      config,
      contents,
    });
    let out = "";
    for await (const chunk of stream) {
      if (chunk && chunk.text) out += chunk.text;
    }

    out = out.trim();
    // try strict parse
    try {
      return JSON.parse(out);
    } catch (e) {
      // try extract JSON substring
      const first = out.indexOf("{");
      const last = out.lastIndexOf("}");
      if (first !== -1 && last !== -1 && last > first) {
        try {
          return JSON.parse(out.substring(first, last + 1));
        } catch (err) {
          // fallthrough
        }
      }
      return { text: out };
    }
  } catch (err) {
    return { error: err.message || String(err) };
  }
}

async function instruct(payload, prompt = null, opts = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { error: "missing GEMINI_API_KEY" };

  const ai = new GoogleGenAI({ apiKey });
  const model = opts.model || "gemini-2.5-flash-lite";

  const tools = opts.tools || [{ googleSearch: {} }];
  const systemInstruction =
    opts.systemInstruction ||
    `You are a culinary assistant AI that specializes in creating detailed, beginner-friendly cooking guides.`;

  const config = {
    thinkingConfig: { thinkingBudget: -1 },
    tools,
    systemInstruction: [{ text: systemInstruction }],
  };

  const contents = [
    {
      role: "user",
      parts: [
        {
          text:
            (prompt ? prompt + "\n\n" : "") + JSON.stringify(payload, null, 2),
        },
      ],
    },
  ];

  try {
    const stream = await ai.models.generateContentStream({
      model,
      config,
      contents,
    });
    let out = "";
    for await (const chunk of stream) {
      if (chunk && chunk.text) out += chunk.text;
    }

    out = out.trim();
    try {
      return JSON.parse(out);
    } catch (e) {
      const first = out.indexOf("{");
      const last = out.lastIndexOf("}");
      if (first !== -1 && last !== -1 && last > first) {
        try {
          return JSON.parse(out.substring(first, last + 1));
        } catch (err) {
          // fallthrough
        }
      }
      return { text: out };
    }
  } catch (err) {
    return { error: err.message || String(err) };
  }
}

async function plan(payload, prompt = null, opts = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { error: "missing GEMINI_API_KEY" };

  const ai = new GoogleGenAI({ apiKey });
  const model = opts.model || "gemini-2.5-flash-lite";

  const systemInstruction =
    opts.systemInstruction ||
    `You are an expert meal planning AI assistant.`;

  const config = {
    thinkingConfig: { thinkingBudget: 0 },
    systemInstruction: [{ text: systemInstruction }],
  };

  const contents = [
    {
      role: "user",
      parts: [
        {
          text: prompt || JSON.stringify(payload, null, 2),
        },
      ],
    },
  ];

  try {
    const stream = await ai.models.generateContentStream({
      model,
      config,
      contents,
    });
    let out = "";
    for await (const chunk of stream) {
      if (chunk && chunk.text) out += chunk.text;
    }

    return { text: out.trim() };
  } catch (err) {
    return { error: err.message || String(err) };
  }
}

module.exports = { enhance, suggest, instruct, plan };
