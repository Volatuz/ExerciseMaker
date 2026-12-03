# exammaker

Math exercises and exams for grades 6 to 9, generated in your own code. Every exercise is **seeded** (the same
options give the same exercise on any machine), **verified** (each generator's answers are recomputed by an
independent checker over thousands of seeds before release) and **localised** (English and Spanish today). It runs
offline in Node and in the browser: no server, no network calls, no dependencies.

132 exercise generators in 14 areas: numeral systems, sets, integers, rational numbers, fractions, decimals,
sequences, algebra, proportionality, measurement, geometry (with figures), statistics, probability and
combinatorics. Each has 1 to 5 difficulty levels and up to six answer types: multiple choice, typed answer, true or
false, multi-select, ordering and matching.

```sh
npm install exammaker
```

```js
import { list, generate, exam } from "exammaker";

// What is there: ids, names in your language, levels and answer types.
const fractions = list({ locale: "es", topic: "fractions" });

// Exercises: every text is ready to show, in the language you ask for.
const [e] = generate({ generator: "fractions.add-subtract", level: 2, locale: "es", seed: 7 });
e.prompt;          // "Halla el valor de la expresión:"
e.math;            // "\\frac{1}{2}+\\frac{5}{8}+\\frac{5}{7}"  (LaTeX: render it with KaTeX or MathJax)
e.answer.text;     // "103/56"
e.steps;           // worked solution, step by step

// A whole exam: questions, answer key and a printable HTML page.
const x = exam({
  items: [
    { generator: "fractions.add-subtract", level: 1, count: 5 },
    { generator: "geometry.slope-two-points", count: 2, format: "choice" },
  ],
  seed: "parcial-1",
  locale: "es",
  title: "Parcial 1",
});
x.key;   // ["−18/35", "1/30", "21/20", "7/24", "16/55", "b", "c"]
x.html;  // standalone page: print it or save it as PDF from a browser
```

Without npm, import the same module from the project's website:

```html
<script type="module">
  import { generate } from "https://volatuz.github.io/ExerciseMaker/api/v1/exammaker.js";
</script>
```

The module is ESM only. It needs Node 18 or later, or any current browser. TypeScript types are included.

**Documentation:** the [project README](https://github.com/Volatuz/ExerciseMaker#use-it-from-code-the-api) has the
full reference. **Live example:** <https://volatuz.github.io/ExerciseMaker/api/v1/>. **Web app:**
<https://volatuz.github.io/ExerciseMaker/>.

## Licence

Code: MIT ([LICENSE](LICENSE)). Exercise content (texts and templates): CC BY-SA 4.0
([LICENSE-CONTENT.md](LICENSE-CONTENT.md)).
