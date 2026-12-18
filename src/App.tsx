import { useEffect, useState } from 'react';
import { GameArena } from './components/GameArena';
import {
  ProfileCareerModal,
  WorldRankingModal,
} from './components/LeaderboardAndProfileModal';
import { MainMenu } from './components/MainMenu';
import { OpponentSelectLobby } from './components/OpponentSelectLobby';
import { PostGameReview } from './components/PostGameReview';
import { TournamentHub } from './components/TournamentHub';
import { db } from './services/databaseAdapter';
import { calculateFideRatingChange, getTierFromRating } from './services/fideRating';
import { sfx } from './services/soundEffects';
import {
  recordUserTournamentResultAndAdvance,
  startNewTournament,
} from './services/tournamentEngine';
import type {
  ActiveTournament,
  AIPlayer,
  GameMode,
  MatchRecord,
  TimeControlConfig,
  TournamentPairing,
  TournamentTemplate,
  UserProfile,
} from './types/game';

type ScreenState =
  | { view: 'menu' }
  | { view: 'lobby'; mode: 'vs_ai' | 'learning' | 'guided' | 'two_players' }
  | {
      view: 'arena';
      mode: GameMode;
      opponent: AIPlayer | null;
      playerColor: 'w' | 'b';
      timeControl: TimeControlConfig;
      rated: boolean;
      secondPlayerName?: string;
      autoRotate2P?: boolean;
      tournamentPairingId?: string;
      tournamentHeaderLabel?: string;
    }
  | { view: 'tournament_hub' }
  | { view: 'review'; record: MatchRecord; returnTo: 'menu' | 'tournament_hub' };

export function App() {
  const [user, setUser] = useState<UserProfile>(() => db.getUserProfile());
  const [aiPlayers, setAiPlayers] = useState<AIPlayer[]>(() => db.getAIPlayers());
  const [matches, setMatches] = useState<MatchRecord[]>(() => db.getMatches());
  const [activeTournament, setActiveTournament] = useState<ActiveTournament | null>(() =>
    db.getActiveTournament()
  );

  const [screen, setScreen] = useState<ScreenState>({ view: 'menu' });
  const [showRankingModal, setShowRankingModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    sfx.enabled = user.soundEnabled;
  }, [user.soundEnabled]);

  const handleSaveUser = (updated: UserProfile) => {
    setUser(updated);
    db.saveUserProfile(updated);
  };

  const handleToggleSound = () => {
    const updated = { ...user, soundEnabled: !user.soundEnabled };
    sfx.enabled = updated.soundEnabled;
    if (updated.soundEnabled) sfx.playMenuSelect();
    handleSaveUser(updated);
  };

  const handleMatchFinished = (rawRecord: MatchRecord, openReviewImmediately: boolean) => {
    if (screen.view !== 'arena') return;

    const finalRecord: MatchRecord = { ...rawRecord };
    const isRatedMatch = screen.rated && screen.mode !== 'two_players' && screen.opponent !== null;

    const updatedUser: UserProfile = { ...user };
    let updatedAIs = [...aiPlayers];

    if (screen.mode !== 'two_players' && screen.opponent) {
      const userScore: 1 | 0.5 | 0 =
        rawRecord.result === '1/2-1/2'
          ? 0.5
          : (rawRecord.result === '1-0' && screen.playerColor === 'w') ||
            (rawRecord.result === '0-1' && screen.playerColor === 'b')
          ? 1
          : 0;

      if (userScore === 1) updatedUser.wins += 1;
      else if (userScore === 0.5) updatedUser.draws += 1;
      else updatedUser.losses += 1;

      if (isRatedMatch) {
        const fideCalc = calculateFideRatingChange({
          playerRating: updatedUser.rating,
          opponentRating: screen.opponent.rating,
          score: userScore,
          ratedGamesPlayed: updatedUser.ratedGamesPlayed,
          everReached2400: updatedUser.everReached2400,
          currentTitle: updatedUser.title,
        });

        finalRecord.playerRatingDelta = fideCalc.roundedDelta;
        finalRecord.kFactorUsed = fideCalc.kFactor;

        updatedUser.rating = fideCalc.newRating;
        updatedUser.peakRating = Math.max(updatedUser.peakRating, fideCalc.newRating);
        updatedUser.everReached2400 = fideCalc.everReached2400;
        updatedUser.ratedGamesPlayed += 1;
        updatedUser.title = fideCalc.achievedTitle;
        updatedUser.ratingHistory = [
          ...updatedUser.ratingHistory.slice(-49),
          {
            date: new Date().toISOString(),
            rating: fideCalc.newRating,
            delta: fideCalc.roundedDelta,
            opponentName: screen.opponent.name,
            opponentRating: screen.opponent.rating,
            result: userScore === 1 ? 'win' : userScore === 0.5 ? 'draw' : 'loss',
            mode: screen.mode,
          },
        ];

        const aiScore = (1 - userScore) as 1 | 0.5 | 0;
        const aiCalc = calculateFideRatingChange({
          playerRating: screen.opponent.rating,
          opponentRating: user.rating,
          score: aiScore,
          ratedGamesPlayed: screen.opponent.gamesPlayed,
          everReached2400: screen.opponent.rating >= 2400,
          currentTitle: screen.opponent.title,
        });

        updatedAIs = updatedAIs.map((ai) => {
          if (ai.id !== screen.opponent?.id) return ai;
          return {
            ...ai,
            rating: aiCalc.newRating,
            tier: getTierFromRating(aiCalc.newRating),
            title: aiCalc.achievedTitle,
            gamesPlayed: ai.gamesPlayed + 1,
            wins: ai.wins + (aiScore === 1 ? 1 : 0),
            draws: ai.draws + (aiScore === 0.5 ? 1 : 0),
            losses: ai.losses + (aiScore === 0 ? 1 : 0),
          };
        });
        setAiPlayers(updatedAIs);
        db.saveAIPlayers(updatedAIs);
      }
    }

    let nextViewAfterClose: 'menu' | 'tournament_hub' = 'menu';
    if (screen.mode === 'tournament' && activeTournament && screen.tournamentPairingId) {
      nextViewAfterClose = 'tournament_hub';
      finalRecord.tournamentId = activeTournament.instanceId;

      const updatedTourney = recordUserTournamentResultAndAdvance(
        activeTournament,
        screen.tournamentPairingId,
        rawRecord.result
      );

      const userInTourney = updatedTourney.participants.find((p) => p.isUser);
      if (userInTourney) {
        userInTourney.rating = updatedUser.rating;
        userInTourney.title = updatedUser.title;
      }

      if (
        updatedTourney.status === 'completed' &&
        updatedTourney.championId === 'USER' &&
        !updatedUser.trophies.includes(updatedTourney.template.realName)
      ) {
        updatedUser.trophies = [...updatedUser.trophies, updatedTourney.template.realName];
      }

      setActiveTournament(updatedTourney);
      db.saveActiveTournament(updatedTourney);
    }

    handleSaveUser(updatedUser);
    db.saveMatch(finalRecord);
    setMatches(db.getMatches());

    if ((openReviewImmediately || screen.mode === 'learning') && finalRecord.moves.length > 0) {
      setScreen({
        view: 'review',
        record: finalRecord,
        returnTo: nextViewAfterClose,
      });
    } else {
      setScreen({ view: nextViewAfterClose });
    }
  };

  const handlePlayTournamentPairing = (pairing: TournamentPairing) => {
    if (!activeTournament) return;
    const playerColor: 'w' | 'b' = pairing.whiteId === 'USER' ? 'w' : 'b';
    const oppId = playerColor === 'w' ? pairing.blackId : pairing.whiteId;
    const opponent = aiPlayers.find((a) => a.id === oppId) ?? aiPlayers[0];

    const matchTC =
      activeTournament.withTime &&
      pairing.isTiebreak &&
      activeTournament.template.tiebreakTimeControl
        ? activeTournament.template.tiebreakTimeControl
        : activeTournament.activeTimeControl;

    setScreen({
      view: 'arena',
      mode: 'tournament',
      opponent,
      playerColor,
      timeControl: matchTC,
      rated: true,
      tournamentPairingId: pairing.id,
      tournamentHeaderLabel: `${activeTournament.template.realName} • Rodada ${activeTournament.currentRound}`,
    });
  };

  const handleExportDatabaseSnapshot = () => {
    const json = db.exportFullDatabaseSnapshot();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grandmaster-arena-db-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {screen.view === 'menu' && (
        <MainMenu
          user={user}
          aiPlayers={aiPlayers}
          activeTournament={activeTournament}
          keyboardDisabled={showRankingModal || showProfileModal}
          onSelectVsAI={() => setScreen({ view: 'lobby', mode: 'vs_ai' })}
          onSelectLearningMode={() => setScreen({ view: 'lobby', mode: 'learning' })}
          onSelectGuidedMode={() => setScreen({ view: 'lobby', mode: 'guided' })}
          onSelectTournaments={() => setScreen({ view: 'tournament_hub' })}
          onSelectTwoPlayers={() => setScreen({ view: 'lobby', mode: 'two_players' })}
          onOpenRanking={() => setShowRankingModal(true)}
          onOpenProfile={() => setShowProfileModal(true)}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen.view === 'lobby' && (
        <OpponentSelectLobby
          mode={screen.mode}
          user={user}
          aiPlayers={aiPlayers}
          onBack={() => setScreen({ view: 'menu' })}
          onStartMatch={(cfg) =>
            setScreen({
              view: 'arena',
              mode: cfg.mode,
              opponent: cfg.opponent,
              playerColor: cfg.playerColor,
              timeControl: cfg.timeControl,
              rated: cfg.rated,
              secondPlayerName: cfg.secondPlayerName,
              autoRotate2P: cfg.autoRotate2P,
            })
          }
        />
      )}

      {screen.view === 'arena' && (
        <GameArena
          mode={screen.mode}
          user={user}
          opponent={screen.opponent}
          playerColor={screen.playerColor}
          timeControl={screen.timeControl}
          rated={screen.rated}
          secondPlayerName={screen.secondPlayerName}
          autoRotate2P={screen.autoRotate2P}
          tournamentHeaderLabel={screen.tournamentHeaderLabel}
          onMatchFinished={handleMatchFinished}
          onAbortToMenu={() => setScreen({ view: 'menu' })}
        />
      )}

      {screen.view === 'tournament_hub' && (
        <TournamentHub
          user={user}
          activeTournament={activeTournament}
          onBack={() => setScreen({ view: 'menu' })}
          onStartTournament={(template: TournamentTemplate, withTime: boolean) => {
            const started = startNewTournament({
              template,
              withTime,
              user,
              allAIs: aiPlayers,
            });
            setActiveTournament(started);
            db.saveActiveTournament(started);
          }}
          onAbandonTournament={() => {
            setActiveTournament(null);
            db.saveActiveTournament(null);
          }}
          onPlayTournamentPairing={handlePlayTournamentPairing}
        />
      )}

      {screen.view === 'review' && (
        <PostGameReview
          record={screen.record}
          onClose={() => setScreen({ view: screen.returnTo })}
          onPlayAgainLearning={
            screen.record.mode === 'learning'
              ? () => setScreen({ view: 'lobby', mode: 'learning' })
              : undefined
          }
        />
      )}

      {showRankingModal && (
        <WorldRankingModal
          user={user}
          aiPlayers={aiPlayers}
          onClose={() => setShowRankingModal(false)}
        />
      )}

      {showProfileModal && (
        <ProfileCareerModal
          user={user}
          matches={matches}
          onClose={() => setShowProfileModal(false)}
          onUpdateNameAndFlag={(name, flag) => {
            const next = { ...user, name, countryFlag: flag };
            handleSaveUser(next);
          }}
          onResetCareer={(startingRating, name) => {
            const fresh = db.resetAllData(startingRating, name);
            setUser(fresh);
            setAiPlayers(db.getAIPlayers());
            setMatches([]);
            setActiveTournament(null);
            setShowProfileModal(false);
          }}
          onExportDatabase={handleExportDatabaseSnapshot}
          onOpenMatchReview={(m) => {
            setShowProfileModal(false);
            setScreen({ view: 'review', record: m, returnTo: 'menu' });
          }}
        />
      )}
    </>
  );
}

export default App;
