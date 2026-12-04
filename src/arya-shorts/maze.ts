/**
 * Pure grid-maze logic for `laberinto.tsx`, kept free of React so it can be
 * checked with plain Node. A maze is drawn as text: `(2 × rows + 1)` lines of
 * `(2 × cols + 1)` characters, `#` for wall and space for open. Cell (r, c)
 * sits at line `2r + 1`, column `2c + 1`; the characters between cells are the
 * walls between them. Gaps in the top border are the entrances and the one gap
 * in the bottom border is the exit to the goal.
 */

export interface Cell {
  row: number;
  col: number;
}

export interface MazeEntrance {
  label: string;
  col: number;
}

export interface MazeSpec {
  grid: string[];
  entrances: MazeEntrance[];
  /** Column of the bottom-row cell whose floor opens onto the goal. */
  goalCol: number;
}

/** A straight wall run between two lattice points, in cell units. */
export interface WallRun {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SolvedMaze {
  rows: number;
  cols: number;
  walls: WallRun[];
  /** Index into `entrances` of the only one that reaches the goal. */
  answer: number;
  /** Per entrance: to the goal cell for the answer, else to its deepest dead end. */
  routes: Cell[][];
}

const WALL = "#";
const STEPS = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
] as const;

function cellKey({ row, col }: Cell): string {
  return `${row},${col}`;
}

function assertShape(spec: MazeSpec, rows: number, cols: number) {
  const { grid, entrances, goalCol } = spec;
  const width = cols * 2 + 1;

  if (rows < 1 || cols < 1 || grid.length !== rows * 2 + 1) {
    throw new Error("Maze grid must have an odd number of lines");
  }

  if (grid.some((line) => line.length !== width)) {
    throw new Error(`Every maze line must be ${width} characters wide`);
  }

  const topGaps = Array.from({ length: cols }, (_, col) => col).filter(
    (col) => grid[0][col * 2 + 1] !== WALL,
  );
  const entranceCols = entrances.map(({ col }) => col).sort((a, b) => a - b);

  if (topGaps.join() !== entranceCols.join()) {
    throw new Error(
      `Top border gaps [${topGaps}] do not match entrances [${entranceCols}]`,
    );
  }

  const bottomGaps = Array.from({ length: cols }, (_, col) => col).filter(
    (col) => grid[rows * 2][col * 2 + 1] !== WALL,
  );

  if (bottomGaps.join() !== String(goalCol)) {
    throw new Error(
      `Bottom border gaps [${bottomGaps}] must be exactly the goal column ${goalCol}`,
    );
  }

  const sidesClosed = grid.every(
    (line) => line[0] === WALL && line[width - 1] === WALL,
  );

  if (!sidesClosed) {
    throw new Error("The maze's left and right borders must be closed");
  }
}

function neighbors(grid: string[], rows: number, cols: number, cell: Cell) {
  return STEPS.map((step) => ({
    row: cell.row + step.row,
    col: cell.col + step.col,
    wall: grid[cell.row * 2 + 1 + step.row][cell.col * 2 + 1 + step.col],
  }))
    .filter(
      ({ row, col, wall }) =>
        row >= 0 && row < rows && col >= 0 && col < cols && wall !== WALL,
    )
    .map(({ row, col }) => ({ row, col }));
}

/** Breadth-first search from one cell: distance and parent of every reachable cell. */
function explore(grid: string[], rows: number, cols: number, start: Cell) {
  const distance = new Map<string, number>([[cellKey(start), 0]]);
  const parent = new Map<string, Cell>();
  const queue: Cell[] = [start];

  for (let index = 0; index < queue.length; index++) {
    const cell = queue[index];

    neighbors(grid, rows, cols, cell)
      .filter((next) => !distance.has(cellKey(next)))
      .forEach((next) => {
        distance.set(cellKey(next), (distance.get(cellKey(cell)) ?? 0) + 1);
        parent.set(cellKey(next), cell);
        queue.push(next);
      });
  }

  return { distance, parent, order: queue };
}

function pathTo(parent: Map<string, Cell>, start: Cell, end: Cell): Cell[] {
  const path: Cell[] = [end];

  while (cellKey(path[0]) !== cellKey(start)) {
    const previous = parent.get(cellKey(path[0]));

    if (!previous) {
      throw new Error(`No path from ${cellKey(start)} to ${cellKey(end)}`);
    }

    path.unshift(previous);
  }

  return path;
}

/** First and last index of every run of two or more `#` in a line. */
function runsIn(text: string): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  const pattern = /#{2,}/g;

  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    runs.push([match.index, match.index + match[0].length - 1]);
  }

  return runs;
}

/** Maximal horizontal and vertical `#` runs, so each wall draws as one stroke. */
function wallRuns(grid: string[]): WallRun[] {
  const horizontal = grid.flatMap((line, y) =>
    y % 2 === 0
      ? runsIn(line).map(([start, end]) => ({
          x1: start / 2,
          y1: y / 2,
          x2: end / 2,
          y2: y / 2,
        }))
      : [],
  );
  const columns = Array.from({ length: grid[0].length }, (_, x) =>
    grid.map((line) => line[x]).join(""),
  );
  const vertical = columns.flatMap((column, x) =>
    x % 2 === 0
      ? runsIn(column).map(([start, end]) => ({
          x1: x / 2,
          y1: start / 2,
          x2: x / 2,
          y2: end / 2,
        }))
      : [],
  );

  return [...horizontal, ...vertical];
}

/**
 * Checks that the entrances lead into separate regions and that exactly one of
 * them reaches the goal, then returns each entrance's route. Throws otherwise,
 * so an unfair maze can never render.
 */
export function solveMaze(spec: MazeSpec): SolvedMaze {
  const rows = (spec.grid.length - 1) / 2;
  const cols = ((spec.grid[0]?.length ?? 0) - 1) / 2;

  assertShape(spec, rows, cols);

  const goal = { row: rows - 1, col: spec.goalCol };
  const searches = spec.entrances.map(({ col }) => {
    const start = { row: 0, col };

    return { start, ...explore(spec.grid, rows, cols, start) };
  });

  searches.forEach((search, index) => {
    const shared = searches.findIndex(
      (other, otherIndex) =>
        otherIndex !== index && search.distance.has(cellKey(other.start)),
    );

    if (shared !== -1) {
      throw new Error(
        `Entrances ${spec.entrances[index].label} and ${spec.entrances[shared].label} connect`,
      );
    }
  });

  const solvers = searches
    .map((search, index) => ({ index, reaches: search.distance.has(cellKey(goal)) }))
    .filter(({ reaches }) => reaches);

  if (solvers.length !== 1) {
    throw new Error(
      `Exactly one entrance must reach the goal; ${solvers.length} do`,
    );
  }

  const answer = solvers[0].index;
  const routes = searches.map((search, index) => {
    if (index === answer) {
      return pathTo(search.parent, search.start, goal);
    }

    const deepest = search.order.reduce((best, cell) =>
      (search.distance.get(cellKey(cell)) ?? 0) >
      (search.distance.get(cellKey(best)) ?? 0)
        ? cell
        : best,
    );

    return pathTo(search.parent, search.start, deepest);
  });

  return { rows, cols, walls: wallRuns(spec.grid), answer, routes };
}
