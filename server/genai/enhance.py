#!/usr/bin/env python3
import os
import sys
import json
from google import genai
from google.genai import types


def main():
    # read JSON payload from stdin
    raw = sys.stdin.read()
    if not raw:
        print(json.dumps({"error": "no input"}))
        return

    try:
        payload = json.loads(raw)
    except Exception as e:
        print(json.dumps({"error": f"invalid json input: {e}"}))
        return

    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        print(json.dumps({"error": "missing GEMINI_API_KEY env var"}))
        return

    client = genai.Client(api_key=api_key)

    # Build an instruction that asks model to return JSON with known schema
    # Provide the form payload and ask to transform/enhance it
    instruction_text = f"""
You are a professional culinary documentation specialist.
Given the following raw recipe draft (JSON), transform and enhance it into a structured JSON object suitable for storing in the recipes database.

InputDraft:
{json.dumps(payload, ensure_ascii=False)}

Return only valid JSON (no additional commentary) with the following keys: title (string), description (string), ingredients (array of objects with quantity and name), instructions (array of strings), utensils (array of strings).
If a field cannot be enhanced, return the original value.
"""

    contents = [
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=instruction_text)],
        )
    ]

    # Use a streaming generate and accumulate text
    try:
        output = []
        for chunk in client.models.generate_content_stream(
            model="gemini-flash-lite-latest",
            contents=contents,
            config=types.GenerateContentConfig(
                thinking_config=types.ThinkingConfig(thinking_budget=-1),
                system_instruction=[
                    types.Part.from_text(text="You are a professional culinary documentation specialist, skilled at transforming basic recipe notes into precise, detailed, and professional cooking guides."),
                ],
            ),
        ):
            # each chunk may contain text
            if getattr(chunk, 'text', None):
                output.append(chunk.text)
        out_text = ''.join(output).strip()
        # Attempt to parse JSON from the model output
        try:
            parsed = json.loads(out_text)
            print(json.dumps(parsed, ensure_ascii=False))
            return
        except Exception:
            # If model didn't return strict json, try to extract a JSON substring
            first = out_text.find('{')
            last = out_text.rfind('}')
            if first != -1 and last != -1 and last > first:
                try:
                    parsed = json.loads(out_text[first:last+1])
                    print(json.dumps(parsed, ensure_ascii=False))
                    return
                except Exception:
                    pass
        # fallback: return full text under 'text' key
        print(json.dumps({"text": out_text}, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e)}))


if __name__ == '__main__':
    main()
