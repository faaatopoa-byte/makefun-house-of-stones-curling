// tournament.js — the eight-team championship bracket. Win your match and
// the bracket advances; each round the opposing skipper gets sharper.

export const TOURNAMENT_TEAMS = [
  { name: 'CRIMSON HOUSE', skip: 'A. Vale', seed: 4, skill: 0.7, isPlayer: true },
  { name: 'GOLDEN BUTTON', skip: 'M. Frost', seed: 5, skill: 0.72 },
  { name: 'NORTH SHEET', skip: 'J. Berg', seed: 1, skill: 0.86 },
  { name: 'PEBBLE KINGS', skip: 'R. Okafor', seed: 8, skill: 0.64 },
  { name: 'HOG LINE CLUB', skip: 'S. Lindqvist', seed: 2, skill: 0.82 },
  { name: 'FREEZE FRAME', skip: 'T. Nakamura', seed: 7, skill: 0.68 },
  { name: 'LAST ROCK CC', skip: 'E. MacLeod', seed: 3, skill: 0.79 },
  { name: 'SWEEP DREAMS', skip: 'P. Dubois', seed: 6, skill: 0.7 },
];

export function createTournamentBracket() {
  const quarterFinals = [
    { home: TOURNAMENT_TEAMS[0], away: TOURNAMENT_TEAMS[1], winner: null, score: null },
    { home: TOURNAMENT_TEAMS[2], away: TOURNAMENT_TEAMS[3], winner: null, score: null },
    { home: TOURNAMENT_TEAMS[4], away: TOURNAMENT_TEAMS[5], winner: null, score: null },
    { home: TOURNAMENT_TEAMS[6], away: TOURNAMENT_TEAMS[7], winner: null, score: null },
  ];
  // The other quarter-finals are settled off-sheet so the bracket always
  // shows a living tournament around the player's match.
  quarterFinals[1].winner = quarterFinals[1].home;
  quarterFinals[1].score = '7–4';
  quarterFinals[2].winner = quarterFinals[2].home;
  quarterFinals[2].score = '6–5';
  quarterFinals[3].winner = quarterFinals[3].away;
  quarterFinals[3].score = '5–8';
  return {
    round: 'QUARTER-FINAL',
    quarterFinals,
    semiFinals: [
      { home: null, away: quarterFinals[1].winner, winner: null, score: null },
      { home: quarterFinals[2].winner, away: quarterFinals[3].winner, winner: null, score: null },
    ],
    final: { home: null, away: null, winner: null, score: null },
    champion: null,
  };
}

export function playerOpponent(bracket) {
  if (bracket.round === 'QUARTER-FINAL') return bracket.quarterFinals[0].away;
  if (bracket.round === 'SEMI-FINAL') return bracket.semiFinals[0].away;
  return bracket.final.away ?? bracket.semiFinals[1].home;
}

// Record the player's match result and advance the whole bracket one round.
export function updateTournamentBracket(bracket, playerWon, scoreText) {
  if (bracket.round === 'QUARTER-FINAL') {
    const match = bracket.quarterFinals[0];
    match.winner = playerWon ? match.home : match.away;
    match.score = scoreText;
    bracket.semiFinals[0].home = match.winner;
    bracket.round = playerWon ? 'SEMI-FINAL' : 'ELIMINATED';
  } else if (bracket.round === 'SEMI-FINAL') {
    const match = bracket.semiFinals[0];
    match.winner = playerWon ? match.home : match.away;
    match.score = scoreText;
    bracket.semiFinals[1].winner = bracket.semiFinals[1].home;
    bracket.semiFinals[1].score = '6–4';
    bracket.final.home = match.winner;
    bracket.final.away = bracket.semiFinals[1].winner;
    bracket.round = playerWon ? 'FINAL' : 'ELIMINATED';
  } else if (bracket.round === 'FINAL') {
    bracket.final.winner = playerWon ? bracket.final.home : bracket.final.away;
    bracket.final.score = scoreText;
    bracket.champion = bracket.final.winner;
    bracket.round = playerWon ? 'CHAMPION' : 'RUNNER-UP';
  }
  return bracket;
}

export function bracketRoundLabel(bracket) {
  return bracket.round;
}
