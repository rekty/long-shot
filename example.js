// Example round recorded from the live openai/gpt-5.4-nano judge by scripts/record-example.mjs.
// The four answers are written by hand as a sample player. Every verdict and
// every share is a real model reply. The app shows it clearly as an example.
export const EXAMPLE = {
    "day": "2026-12-27",
    "model": "openai/gpt-5.4-nano",
    "maxBonus": 25,
    "entries": [
        {
            "question": {
                "id": "country-p",
                "text": "Name a country that starts with the letter P."
            },
            "answer": "Peru",
            "guess": 20,
            "verdict": {
                "valid": true,
                "why": "Valid: Peru is a real country and starts with the letter P.",
                "share": 35,
                "shareWhy": "Many will answer with common P countries like Peru, so it’s moderately frequent."
            },
            "score": {
                "valid": true,
                "base": 65,
                "bonus": 10,
                "gap": 15,
                "total": 75
            }
        },
        {
            "question": {
                "id": "number-1-10",
                "text": "Name a whole number from 1 to 10."
            },
            "answer": "7",
            "guess": 30,
            "verdict": {
                "valid": true,
                "why": "Valid: 7 is a whole number between 1 and 10.",
                "share": 15,
                "shareWhy": "Several numbers fit; 7 is one option so moderate but not most common."
            },
            "score": {
                "valid": true,
                "base": 85,
                "bonus": 10,
                "gap": 15,
                "total": 95
            }
        },
        {
            "question": {
                "id": "breakfast",
                "text": "Name a food people often eat for breakfast."
            },
            "answer": "toast",
            "guess": 15,
            "verdict": {
                "valid": true,
                "why": "Valid: Toast is a common breakfast food people frequently eat.",
                "share": 85,
                "shareWhy": "Toast is very mainstream and many people would name it as a breakfast item."
            },
            "score": {
                "valid": true,
                "base": 15,
                "bonus": 0,
                "gap": 70,
                "total": 15
            }
        },
        {
            "question": {
                "id": "sea-animal",
                "text": "Name an animal that lives in the sea."
            },
            "answer": "narwhal",
            "guess": 5,
            "verdict": {
                "valid": true,
                "why": "Valid: Narwhal is a real animal that lives in the ocean.",
                "share": 18,
                "shareWhy": "Narwhal is fairly well-known but less common than answers like dolphin or whale."
            },
            "score": {
                "valid": true,
                "base": 82,
                "bonus": 12,
                "gap": 13,
                "total": 94
            }
        }
    ],
    "total": 279
};
