export const SUPPORTED_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'java',
  'cpp',
  'go',
  'sql',
  'html',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const STARTER_TEMPLATES: Record<string, string> = {
  typescript: `// TypeScript Live Pair Programming Workspace
interface MentorshipGoal {
  topic: string;
  completed: boolean;
}

function summarizeGoals(goals: MentorshipGoal[]): string {
  const done = goals.filter((g) => g.completed).length;
  return \`Completed \${done} of \${goals.length} goals\`;
}

console.log(
  summarizeGoals([
    { topic: "Type Narrowing", completed: true },
    { topic: "Async Patterns", completed: false },
  ])
);
`,
  javascript: `// JavaScript Live Pair Programming Workspace
function debounce(fn, delayMs = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

const logSearch = debounce((q) => console.log("Searching for:", q), 50);
logSearch("react");
logSearch("react hooks");
`,
  python: `# Python Live Pair Programming Workspace
from collections import Counter

def top_k_frequent(nums: list[int], k: int) -> list[int]:
    counts = Counter(nums)
    return [num for num, _ in counts.most_common(k)]


if __name__ == "__main__":
    print(top_k_frequent([1, 1, 1, 2, 2, 3], 2))
`,
  java: `// Java Live Pair Programming Workspace
import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> topics = Arrays.asList("OOP", "Streams", "Concurrency");
        System.out.println("Session Topics: " + topics);
    }
}
`,
  cpp: `// C++ Live Pair Programming Workspace
#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums = {2, 7, 11, 15};
    std::cout << "Vector size: " << nums.size() << std::endl;
    return 0;
}
`,
  go: `// Go Live Pair Programming Workspace
package main

import "fmt"

func main() {
    fmt.Println("Welcome to your 1-on-1 Go mentorship session!")
}
`,
  sql: `-- SQL Live Pair Programming Workspace
SELECT
  s.id,
  s.title,
  s.status,
  COUNT(m.id) AS message_count
FROM sessions s
LEFT JOIN messages m ON m.session_id = s.id
GROUP BY s.id
ORDER BY s.created_at DESC;
`,
  html: `<!-- HTML Live Pair Programming Workspace -->
<section class="card">
  <h1>1-on-1 Pair Programming</h1>
  <p>Edit collaboratively in real time.</p>
</section>
`,
};

export function getStarterTemplate(language: string): string {
  return STARTER_TEMPLATES[language] ?? STARTER_TEMPLATES.typescript;
}
