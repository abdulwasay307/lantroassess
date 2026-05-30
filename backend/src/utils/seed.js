import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/User.js';
import Problem from '../models/Problem.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Shared C++ Boilerplate Drivers
const cppStringDriver = `
#include <iostream>
#include <string>

std::string extractString(const std::string& json, const std::string& key) {
    size_t keyPos = json.find("\\"" + key + "\\"");
    if (keyPos == std::string::npos) return "";
    size_t colonPos = json.find(":", keyPos);
    if (colonPos == std::string::npos) return "";
    size_t startQuote = json.find("\\"", colonPos);
    if (startQuote == std::string::npos) return "";
    size_t endQuote = json.find("\\"", startQuote + 1);
    if (endQuote == std::string::npos) return "";
    return json.substr(startQuote + 1, endQuote - startQuote - 1);
}

int main() {
    std::string input;
    std::string line;
    while (std::getline(std::cin, line)) {
        input += line;
    }
    std::string s = extractString(input, "word");
    if (s.empty()) s = extractString(input, "s");
    std::string result = solve(s);
    std::cout << "\\"" << result << "\\"" << std::endl;
    return 0;
}
`;

const cppIntDriver = `
#include <iostream>
#include <string>

std::string extractString(const std::string& json, const std::string& key) {
    size_t keyPos = json.find("\\"" + key + "\\"");
    if (keyPos == std::string::npos) return "";
    size_t colonPos = json.find(":", keyPos);
    if (colonPos == std::string::npos) return "";
    size_t startQuote = json.find("\\"", colonPos);
    if (startQuote == std::string::npos) return "";
    size_t endQuote = json.find("\\"", startQuote + 1);
    if (endQuote == std::string::npos) return "";
    return json.substr(startQuote + 1, endQuote - startQuote - 1);
}

int main() {
    std::string input;
    std::string line;
    while (std::getline(std::cin, line)) {
        input += line;
    }
    std::string s = extractString(input, "s");
    if (s.empty()) s = extractString(input, "word");
    std::cout << solve(s) << std::endl;
    return 0;
}
`;

// Shared C Boilerplate Drivers
const cStringDriver = `
#include <stdio.h>
#include <string.h>

void extractString(const char* json, const char* key, char* output, int max_len) {
    char search_key[128];
    sprintf(search_key, "\\"%s\\"", key);
    char* key_pos = strstr(json, search_key);
    if (!key_pos) { output[0] = '\\0'; return; }
    char* colon_pos = strchr(key_pos, ':');
    if (!colon_pos) { output[0] = '\\0'; return; }
    char* start_quote = strchr(colon_pos, '\\"');
    if (!start_quote) { output[0] = '\\0'; return; }
    char* end_quote = strchr(start_quote + 1, '\\"');
    if (!end_quote) { output[0] = '\\0'; return; }
    int len = end_quote - start_quote - 1;
    if (len >= max_len) len = max_len - 1;
    strncpy(output, start_quote + 1, len);
    output[len] = '\\0';
}

int main() {
    static char input[65536];
    char temp[1024];
    while (fgets(temp, sizeof(temp), stdin)) {
        strcat(input, temp);
    }
    char s[16384];
    extractString(input, "word", s, sizeof(s));
    if (s[0] == '\\0') extractString(input, "s", s, sizeof(s));
    char result[32768] = {0};
    solve(s, result);
    printf("\\"%s\\"\\n", result);
    return 0;
}
`;

const cIntDriver = `
#include <stdio.h>
#include <string.h>

void extractString(const char* json, const char* key, char* output, int max_len) {
    char search_key[128];
    sprintf(search_key, "\\"%s\\"", key);
    char* key_pos = strstr(json, search_key);
    if (!key_pos) { output[0] = '\\0'; return; }
    char* colon_pos = strchr(key_pos, ':');
    if (!colon_pos) { output[0] = '\\0'; return; }
    char* start_quote = strchr(colon_pos, '\\"');
    if (!start_quote) { output[0] = '\\0'; return; }
    char* end_quote = strchr(start_quote + 1, '\\"');
    if (!end_quote) { output[0] = '\\0'; return; }
    int len = end_quote - start_quote - 1;
    if (len >= max_len) len = max_len - 1;
    strncpy(output, start_quote + 1, len);
    output[len] = '\\0';
}

int main() {
    static char input[65536];
    char temp[1024];
    while (fgets(temp, sizeof(temp), stdin)) {
        strcat(input, temp);
    }
    char s[32768];
    extractString(input, "s", s, sizeof(s));
    if (s[0] == '\\0') extractString(input, "word", s, sizeof(s));
    printf("%d\\n", solve(s));
    return 0;
}
`;

const problems = [
  {
    title: "Phone Keypad Typing Sequence",
    difficulty: "easy",
    description: `Given a string consisting of lowercase English letters, return the sequence of keypad presses required to type the word on a traditional mobile phone keypad.
Each key contains multiple letters:
* **2**: a, b, c
* **3**: d, e, f
* **4**: g, h, i
* **5**: j, k, l
* **6**: m, n, o
* **7**: p, q, r, s
* **8**: t, u, v
* **9**: w, x, y, z

To type a letter, press its corresponding key multiple times based on its position on that key.
For example:
* 'a' → press 2 once → "2"
* 'b' → press 2 twice → "22"
* 'c' → press 2 three times → "222"

Return the complete sequence for the given word.`,
    constraints: [
      "1 <= word.length <= 10",
      "word contains only lowercase English letters."
    ],
    inputFormat: "A JSON object containing: { \"word\": string }",
    outputFormat: "A string representing the keypad presses sequence.",
    examples: [
      {
        input: "{ \"word\": \"cat\" }",
        output: "\"22228\"",
        explanation: "c -> '222', a -> '2', t -> '8'. Result = '22228'."
      },
      {
        input: "{ \"word\": \"dog\" }",
        output: "\"36664\"",
        explanation: "d -> '3', o -> '666', g -> '4'. Result = '36664'."
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(word) {
    // Write your solution here

}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  console.log(JSON.stringify(solve(input.word)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `def solve(word: str) -> str:
    # Write your solution here
    pass
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['word'])
    print(json.dumps(res))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>

std::string solve(std::string word) {
    // Write your solution here
    return "";
}`,
        driver: cppStringDriver
      },
      {
        language: "c",
        code: `#include <string.h>

void solve(const char* word, char* result) {
    // Write your solution here
    result[0] = '\\0';
}`,
        driver: cStringDriver
      }
    ],
    testCases: [
      { input: "{ \"word\": \"cat\" }", expectedOutput: "\"22228\"", isHidden: false },
      { input: "{ \"word\": \"dog\" }", expectedOutput: "\"36664\"", isHidden: false },
      { input: "{ \"word\": \"hello\" }", expectedOutput: "\"4433555555666\"", isHidden: true },
      { input: "{ \"word\": \"z\" }", expectedOutput: "\"9999\"", isHidden: true },
      { input: "{ \"word\": \"a\" }", expectedOutput: "\"2\"", isHidden: true }
    ]
  },
  {
    title: "Substring with Concatenation of All Words",
    difficulty: "hard",
    description: `You are given a string \`s\` and an array of strings \`words\`. All strings in \`words\` have the same length.
A valid concatenation is a substring formed by joining all the words in any order, using each word exactly once and without any extra characters in between.

Return all starting indices in \`s\` where a valid concatenation appears. You can return the answer in any order.`,
    constraints: [
      "1 <= s.length <= 10^4",
      "1 <= words.length <= 5000",
      "1 <= words[i].length <= 30",
      "s and words[i] consist only of lowercase English letters."
    ],
    inputFormat: "A JSON object containing: { \"s\": string, \"words\": string[] }",
    outputFormat: "A JSON list of integers representing the starting indices.",
    examples: [
      {
        input: "{ \"s\": \"barfoothefoobarman\", \"words\": [\"foo\", \"bar\"] }",
        output: "[0,9]",
        explanation: "Substring starting at index 0 is 'barfoo' (concatenation of 'bar', 'foo'). Substring starting at index 9 is 'foobar' (concatenation of 'foo', 'bar')."
      },
      {
        input: "{ \"s\": \"wordgoodgoodgoodbestword\", \"words\": [\"word\", \"good\", \"best\", \"word\"] }",
        output: "[]",
        explanation: "No substring contains all words exactly once."
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(s, words) {
    // Write your solution here
    return [];
}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  const res = solve(input.s, input.words);
  console.log(JSON.stringify(res.sort((a, b) => a - b)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `from typing import List

def solve(s: str, words: List[str]) -> List[int]:
    # Write your solution here
    return []
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['s'], input_data['words'])
    print(json.dumps(sorted(res)))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>
#include <vector>

std::vector<int> solve(std::string s, std::vector<std::string> words) {
    // Write your solution here
    return {};
}`,
        driver: `
#include <iostream>
#include <string>
#include <vector>

std::string extractString(const std::string& json, const std::string& key) {
    size_t keyPos = json.find("\\"" + key + "\\"");
    if (keyPos == std::string::npos) return "";
    size_t colonPos = json.find(":", keyPos);
    if (colonPos == std::string::npos) return "";
    size_t startQuote = json.find("\\"", colonPos);
    if (startQuote == std::string::npos) return "";
    size_t endQuote = json.find("\\"", startQuote + 1);
    if (endQuote == std::string::npos) return "";
    return json.substr(startQuote + 1, endQuote - startQuote - 1);
}

std::vector<std::string> extractStringArray(const std::string& json, const std::string& key) {
    std::vector<std::string> result;
    size_t keyPos = json.find("\\"" + key + "\\"");
    if (keyPos == std::string::npos) return result;
    size_t startBracket = json.find("[", keyPos);
    if (startBracket == std::string::npos) return result;
    size_t endBracket = json.find("]", startBracket);
    if (endBracket == std::string::npos) return result;
    
    std::string arrayContent = json.substr(startBracket + 1, endBracket - startBracket - 1);
    size_t pos = 0;
    while (true) {
        size_t startQuote = arrayContent.find("\\"", pos);
        if (startQuote == std::string::npos) break;
        size_t endQuote = arrayContent.find("\\"", startQuote + 1);
        if (endQuote == std::string::npos) break;
        result.push_back(arrayContent.substr(startQuote + 1, endQuote - startQuote - 1));
        pos = endQuote + 1;
    }
    return result;
}

int main() {
    std::string input;
    std::string line;
    while (std::getline(std::cin, line)) {
        input += line;
    }
    std::string s = extractString(input, "s");
    std::vector<std::string> words = extractStringArray(input, "words");
    std::vector<int> result = solve(s, words);
    std::cout << "[";
    for (size_t i = 0; i < result.size(); ++i) {
        std::cout << result[i];
        if (i + 1 < result.size()) std::cout << ",";
    }
    std::cout << "]" << std::endl;
    return 0;
}
`
      },
      {
        language: "c",
        code: `#include <string.h>

int solve(const char* s, char words[][128], int wordsSize, int* result) {
    // Write your solution here
    return 0;
}`,
        driver: `
#include <stdio.h>
#include <string.h>

void extractString(const char* json, const char* key, char* output, int max_len) {
    char search_key[128];
    sprintf(search_key, "\\"%s\\"", key);
    char* key_pos = strstr(json, search_key);
    if (!key_pos) { output[0] = '\\0'; return; }
    char* colon_pos = strchr(key_pos, ':');
    if (!colon_pos) { output[0] = '\\0'; return; }
    char* start_quote = strchr(colon_pos, '\\"');
    if (!start_quote) { output[0] = '\\0'; return; }
    char* end_quote = strchr(start_quote + 1, '\\"');
    if (!end_quote) { output[0] = '\\0'; return; }
    int len = end_quote - start_quote - 1;
    if (len >= max_len) len = max_len - 1;
    strncpy(output, start_quote + 1, len);
    output[len] = '\\0';
}

int extractStringArray(const char* json, const char* key, char output[][128], int max_items) {
    char search_key[128];
    sprintf(search_key, "\\"%s\\"", key);
    char* key_pos = strstr(json, search_key);
    if (!key_pos) return 0;
    char* start_bracket = strchr(key_pos, '[');
    if (!start_bracket) return 0;
    char* end_bracket = strchr(start_bracket, ']');
    if (!end_bracket) return 0;
    
    int count = 0;
    char* ptr = start_bracket + 1;
    while (ptr < end_bracket && count < max_items) {
        char* start_quote = strchr(ptr, '\\"');
        if (!start_quote || start_quote > end_bracket) break;
        char* end_quote = strchr(start_quote + 1, '\\"');
        if (!end_quote || end_quote > end_bracket) break;
        
        int len = end_quote - start_quote - 1;
        if (len > 127) len = 127;
        strncpy(output[count], start_quote + 1, len);
        output[count][len] = '\\0';
        count++;
        ptr = end_quote + 1;
    }
    return count;
}

int main() {
    static char input[65536];
    char temp[1024];
    while (fgets(temp, sizeof(temp), stdin)) {
        strcat(input, temp);
    }
    static char s[16384];
    extractString(input, "s", s, sizeof(s));
    static char words[100][128];
    int wordsSize = extractStringArray(input, "words", words, 100);
    int result[2048];
    int resultSize = solve(s, words, wordsSize, result);
    printf("[");
    for (int i = 0; i < resultSize; ++i) {
        printf("%d", result[i]);
        if (i + 1 < resultSize) printf(",");
    }
    printf("]\\n");
    return 0;
}
`
      }
    ],
    testCases: [
      { input: "{ \"s\": \"barfoothefoobarman\", \"words\": [\"foo\", \"bar\"] }", expectedOutput: "[0,9]", isHidden: false },
      { input: "{ \"s\": \"wordgoodgoodgoodbestword\", \"words\": [\"word\", \"good\", \"best\", \"word\"] }", expectedOutput: "[]", isHidden: false },
      { input: "{ \"s\": \"barfoofoobarthefoobarman\", \"words\": [\"bar\", \"foo\", \"the\"] }", expectedOutput: "[6,9,12]", isHidden: false },
      { input: "{ \"s\": \"wordgoodgoodgoodbestword\", \"words\": [\"word\", \"good\", \"best\", \"good\"] }", expectedOutput: "[]", isHidden: true },
      { input: "{ \"s\": \"lingmindraboofooowingdingbarrwingmonkeypoundcake\", \"words\": [\"fooo\", \"barr\", \"wing\", \"ding\"] }", expectedOutput: "[13]", isHidden: true }
    ]
  },
  {
    title: "Longest Valid Parentheses",
    difficulty: "hard",
    description: `Given a string \`s\` containing only the characters '(' and ')', return the length of the longest valid (well-formed) parentheses substring.
A valid parentheses substring is a contiguous part of the string where every opening parenthesis has a corresponding closing parenthesis in the correct order.`,
    constraints: [
      "0 <= s.length <= 3 * 10^4",
      "s[i] is either '(' or ')' only."
    ],
    inputFormat: "A JSON object containing: { \"s\": string }",
    outputFormat: "An integer representing the length of the longest valid parentheses.",
    examples: [
      {
        input: "{ \"s\": \"(()\" }",
        output: "2",
        explanation: "The longest valid parentheses substring is '()'."
      },
      {
        input: "{ \"s\": \")()())\" }",
        output: "4",
        explanation: "The longest valid parentheses substring is '()()'."
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(s) {
    // Write your solution here
    return 0;
}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  console.log(JSON.stringify(solve(input.s)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `def solve(s: str) -> int:
    # Write your solution here
    return 0
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['s'])
    print(json.dumps(res))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>

int solve(std::string s) {
    // Write your solution here
    return 0;
}`,
        driver: cppIntDriver
      },
      {
        language: "c",
        code: `#include <string.h>

int solve(const char* s) {
    // Write your solution here
    return 0;
}`,
        driver: cIntDriver
      }
    ],
    testCases: [
      { input: "{ \"s\": \"(()\" }", expectedOutput: "2", isHidden: false },
      { input: "{ \"s\": \")()())\" }", expectedOutput: "4", isHidden: false },
      { input: "{ \"s\": \"\" }", expectedOutput: "0", isHidden: false },
      { input: "{ \"s\": \"()(()\" }", expectedOutput: "2", isHidden: true },
      { input: "{ \"s\": \"()()()(()\" }", expectedOutput: "6", isHidden: true }
    ]
  },
  {
    title: "Morse Code Translation",
    difficulty: "easy",
    description: `Given a string consisting of lowercase English letters, return its Morse code representation.
Each English letter has a corresponding Morse code sequence.
The mapping of letters to Morse code is:
* a: \`.-\`, b: \`-...\`, c: \`-.-.\`, d: \`-..\`, e: \`.\`, f: \`..-\`, g: \`--.\`, h: \`....\`, i: \`..\`, j: \`.---\`, k: \`-.-\`, l: \`.-..\`, m: \`--\`, n: \`.-.\`, o: \`---\`, p: \`.--.\`, q: \`--.-\`, r: \`.-.\`, s: \`...\`, t: \`-\`, u: \`..-\`, v: \`...-\`, w: \`.--\`, x: \`-..-\`, y: \`-.--\`, z: \`--..\`

Return the complete Morse code string separated by spaces.`,
    constraints: [
      "1 <= word.length <= 20",
      "word contains only lowercase English letters."
    ],
    inputFormat: "A JSON object containing: { \"word\": string }",
    outputFormat: "A string of morse symbols separated by spaces.",
    examples: [
      {
        input: "{ \"word\": \"cat\" }",
        output: "\"-.-. .- -\"",
        explanation: "c -> '-.-.', a -> '.-', t -> '-'. Result = '-.-. .- -'."
      },
      {
        input: "{ \"word\": \"dog\" }",
        output: "\"-.. --- --.\"",
        explanation: "d -> '-..', o -> '---', g -> '--.'. Result = '-.. --- --.'"
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(word) {
    // Write your solution here
    return "";
}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  console.log(JSON.stringify(solve(input.word)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `def solve(word: str) -> str:
    # Write your solution here
    return ""
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['word'])
    print(json.dumps(res))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>

std::string solve(std::string word) {
    // Write your solution here
    return "";
}`,
        driver: cppStringDriver
      },
      {
        language: "c",
        code: `#include <string.h>

void solve(const char* word, char* result) {
    // Write your solution here
    result[0] = '\\0';
}`,
        driver: cStringDriver
      }
    ],
    testCases: [
      { input: "{ \"word\": \"cat\" }", expectedOutput: "\"-.-. .- -\"", isHidden: false },
      { input: "{ \"word\": \"dog\" }", expectedOutput: "\"-.. --- --.\"", isHidden: false },
      { input: "{ \"word\": \"hello\" }", expectedOutput: "\".... . .-.. .-.. ---\"", isHidden: true },
      { input: "{ \"word\": \"a\" }", expectedOutput: "\".-\"", isHidden: true }
    ]
  },
  {
    title: "Longest Balanced Binary Substring",
    difficulty: "medium",
    description: `Given a binary string \`s\` containing only '0' and '1', return the length of the longest substring where the number of consecutive 0s and consecutive 1s are equal.
The substring must contain all 0s together followed by all 1s together (e.g. '0011'), or vice versa.`,
    constraints: [
      "1 <= s.length <= 10^5",
      "s[i] is either '0' or '1'."
    ],
    inputFormat: "A JSON object containing: { \"s\": string }",
    outputFormat: "An integer representing the length of the longest balanced substring.",
    examples: [
      {
        input: "{ \"s\": \"00110011\" }",
        output: "4",
        explanation: "The longest balanced substring is '0011' or '1100'."
      },
      {
        input: "{ \"s\": \"10101\" }",
        output: "2",
        explanation: "The longest balanced substring is '10' or '01'."
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(s) {
    // Write your solution here
    return 0;
}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  console.log(JSON.stringify(solve(input.s)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `def solve(s: str) -> int:
    # Write your solution here
    return 0
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['s'])
    print(json.dumps(res))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>

int solve(std::string s) {
    // Write your solution here
    return 0;
}`,
        driver: cppIntDriver
      },
      {
        language: "c",
        code: `#include <string.h>

int solve(const char* s) {
    // Write your solution here
    return 0;
}`,
        driver: cIntDriver
      }
    ],
    testCases: [
      { input: "{ \"s\": \"00110011\" }", expectedOutput: "4", isHidden: false },
      { input: "{ \"s\": \"10101\" }", expectedOutput: "2", isHidden: false },
      { input: "{ \"s\": \"000111\" }", expectedOutput: "6", isHidden: true },
      { input: "{ \"s\": \"00011\" }", expectedOutput: "4", isHidden: true },
      { input: "{ \"s\": \"001\" }", expectedOutput: "2", isHidden: true }
    ]
  },
  {
    title: "Minimum Additions to Make Parentheses Valid",
    difficulty: "medium",
    description: `Given a string \`s\` containing only '(' and ')', return the minimum number of parentheses needed to make the string valid.
A parentheses string is valid if:
1. Every opening bracket has a matching closing bracket.
2. Brackets are properly ordered.`,
    constraints: [
      "1 <= s.length <= 10^5",
      "s[i] is either '(' or ')'."
    ],
    inputFormat: "A JSON object containing: { \"s\": string }",
    outputFormat: "An integer representing the minimum parentheses required.",
    examples: [
      {
        input: "{ \"s\": \"())\" }",
        output: "1",
        explanation: "Add one '(' at the beginning or one ')' at the end."
      },
      {
        input: "{ \"s\": \"(((\" }",
        output: "3",
        explanation: "Three ')' are needed at the end to make it valid."
      }
    ],
    starterCode: [
      {
        language: "javascript",
        code: `function solve(s) {
    // Write your solution here
    return 0;
}`,
        driver: `
const fs = require('fs');
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));
  console.log(JSON.stringify(solve(input.s)));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
`
      },
      {
        language: "python",
        code: `def solve(s: str) -> int:
    # Write your solution here
    return 0
`,
        driver: `
import json
import sys
try:
    input_data = json.loads(sys.stdin.read())
    res = solve(input_data['s'])
    print(json.dumps(res))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
`
      },
      {
        language: "cpp",
        code: `#include <string>

int solve(std::string s) {
    // Write your solution here
    return 0;
}`,
        driver: cppIntDriver
      },
      {
        language: "c",
        code: `#include <string.h>

int solve(const char* s) {
    // Write your solution here
    return 0;
}`,
        driver: cIntDriver
      }
    ],
    testCases: [
      { input: "{ \"s\": \"())\" }", expectedOutput: "1", isHidden: false },
      { input: "{ \"s\": \"(((\" }", expectedOutput: "3", isHidden: false },
      { input: "{ \"s\": \"()\" }", expectedOutput: "0", isHidden: false },
      { input: "{ \"s\": \"((())\" }", expectedOutput: "1", isHidden: true },
      { input: "{ \"s\": \"()))((\" }", expectedOutput: "4", isHidden: true }
    ]
  }
];

async function seed() {
  try {
    const mongoUri = process.env.MONGO_DB_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/coding-assessment';
    console.log(`Connecting to MongoDB at: ${mongoUri}`);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Seed Admin User
    await User.deleteMany({});
    console.log('Cleared Users.');
    
    const admin = new User({
      username: 'admin',
      email: 'admin@lantrotech.com',
      password: 'admin123'
    });
    await admin.save();
    console.log('Admin user seeded (admin@lantrotech.com / admin123).');

    // Seed Problems
    await Problem.deleteMany({});
    console.log('Cleared Problems.');
    
    const insertedProblems = await Problem.insertMany(problems);
    console.log(`Seeded ${insertedProblems.length} problems successfully!`);
    
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

seed();
