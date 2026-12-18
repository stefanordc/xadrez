import { useEffect, useMemo, useState } from 'react';
import { GameArena } from './components/GameArena';
import {
  ProfileCareerModal,
  WorldRankingModal,
} from './components/LeaderboardAndProfileModal';
import { MainMenu } from './components/MainMenu';
import { OpponentSelectLobby } from './components/OpponentSelectLobby';
import { PlacementIntroModal, PlacementResultModal } from './components/PlacementModals';
import { PostGameReview } from './components/PostGameReview';
import { TournamentHub } from './components/TournamentHub';
import { UNTIMED_CONTROL } from './data/timeControls';
import { db } from './services/databaseAdapter';
import {
  calculateFideRatingChange,
  calculateInitialFideRatingFromPlacement,
  getTierFromRating,
  pickNextPlacementOpponent,
  PLACEMENT_GAMES_REQUIRED,
  type PlacementCalibrationResult,
} from './services/fideRating';
import { sfx } from './services/soundEffects';
import type { CloudSyncStatus } from './services/supabaseSync';
import {
  recordUserTournamentResultAndAdvance,
  startNewTournament,
} from './services/tournamentEngine';
import type {
  ActiveTournament,
  AIPlayer,
  GameMode,
  MatchRecord,
  PlacementGameRecord,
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
      placementHeaderLabel?: string;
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

  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('offline_unconfigured');
  const [screen, setScreen] = useState<ScreenState>({ view: 'menu' });
  const [showRankingModal, setShowRankingModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPlacementIntro, setShowPlacementIntro] = useState(false);
  const [calibrationReveal, setCalibrationReveal] = useState<PlacementCalibrationResult | null>(
    null
  );

  useEffect(() => {
    sfx.enabled = user.soundEnabled;
  }, [user.soundEnabled]);

  // Sincronização inicial com Supabase PostgreSQL (quando configurado via .env)
  useEffect(() => {
    let active = true;
    db.syncWithCloud().then((res) => {
      if (!active) return;
      setCloudStatus(res.status);
      if (res.updatedFromCloud) {
        setUser(db.getUserProfile());
        setAiPlayers(db.getAIPlayers());
        setMatches(db.getMatches());
        setActiveTournament(db.getActiveTournament());
      }
    });
    return () => {
      active = false;
    };
  }, []);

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

  // Próximo adversário e cor designados automaticamente para a avaliação inicial
  const nextPlacementOpponent = useMemo(
    () => pickNextPlacementOpponent(user.placementGames, aiPlayers),
    [aiPlayers, user.placementGames]
  );
  const nextPlacementColor: 'w' | 'b' = user.placementGames.length % 2 === 0 ? 'w' : 'b';

  const launchNextPlacementGame = () => {
    const gameNum = user.placementGames.length + 1;
    setShowPlacementIntro(false);
    setScreen({
      view: 'arena',
      mode: 'placement',
      opponent: nextPlacementOpponent,
      playerColor: nextPlacementColor,
      timeControl: UNTIMED_CONTROL,
      rated: false,
      placementHeaderLabel: `Avaliação Inicial • Amistoso ${gameNum} de ${PLACEMENT_GAMES_REQUIRED}`,
    });
  };

  const handleMatchFinished = (rawRecord: MatchRecord, openReviewImmediately: boolean) => {
    if (screen.view !== 'arena') return;

    const finalRecord: MatchRecord = { ...rawRecord };
    const updatedUser: UserProfile = {
      ...user,
      placementGames: [...user.placementGames],
      ratingHistory: [...user.ratingHistory],
      trophies: [...user.trophies],
    };

    // ==================== FLUXO DE 5 AMISTOSOS DE AVALIAÇÃO ====================
    if (screen.mode === 'placement' && screen.opponent) {
      const userScore: 1 | 0.5 | 0 =
        rawRecord.result === '1/2-1/2'
          ? 0.5
          : (rawRecord.result === '1-0' && screen.playerColor === 'w') ||
            (rawRecord.result === '0-1' && screen.playerColor === 'b')
          ? 1
          : 0;

      const userAccuracy =
        screen.playerColor === 'w'
          ? rawRecord.whiteAccuracy ?? 50
          : rawRecord.blackAccuracy ?? 50;

      const placementEntry: PlacementGameRecord = {
        gameNumber: updatedUser.placementGames.length + 1,
        opponentId: screen.opponent.id,
        opponentName: screen.opponent.name,
        opponentFlag: screen.opponent.countryFlag,
        opponentRating: screen.opponent.rating,
        playerColor: screen.playerColor,
        result: rawRecord.result,
        score: userScore,
        accuracy: userAccuracy,
        playedAt: new Date().toISOString(),
      };

      updatedUser.placementGames.push(placementEntry);

      if (updatedUser.placementGames.length >= PLACEMENT_GAMES_REQUIRED) {
        const calibration = calculateInitialFideRatingFromPlacement(updatedUser.placementGames);
        updatedUser.isCalibrated = true;
        updatedUser.rating = calibration.initialRating;
        updatedUser.peakRating = calibration.initialRating;
        updatedUser.title = calibration.title;
        updatedUser.everReached2400 = calibration.initialRating >= 2400;
        updatedUser.ratingHistory = [
          {
            date: new Date().toISOString(),
            rating: calibration.initialRating,
            delta: 0,
            opponentName: 'Avaliação Inicial (5 amistosos)',
            opponentRating: calibration.averageOpponentRating,
            result:
              calibration.totalScore > 2.5
                ? 'win'
                : calibration.totalScore < 2.5
                ? 'loss'
                : 'draw',
            mode: 'placement',
          },
        ];
        setCalibrationReveal(calibration);
        setShowPlacementIntro(false);
      } else {
        setShowPlacementIntro(true);
      }

      handleSaveUser(updatedUser);
      db.saveMatch(finalRecord);
      setMatches(db.getMatches());

      if (openReviewImmediately && finalRecord.moves.length > 0) {
        setScreen({ view: 'review', record: finalRecord, returnTo: 'menu' });
      } else {
        setScreen({ view: 'menu' });
      }
      return;
    }

    // ==================== FLUXO NORMAL (JOGADOR CALIBRADO) ====================
    const isRatedMatch =
      screen.rated &&
      screen.mode !== 'two_players' &&
      screen.opponent !== null &&
      updatedUser.isCalibrated &&
      updatedUser.rating !== null;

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

      if (isRatedMatch && updatedUser.rating !== null) {
        const previousUserRating = updatedUser.rating;
        const fideCalc = calculateFideRatingChange({
          playerRating: previousUserRating,
          opponentRating: screen.opponent.rating,
          score: userScore,
          ratedGamesPlayed: updatedUser.ratedGamesPlayed,
          everReached2400: updatedUser.everReached2400,
          currentTitle: updatedUser.title,
        });

        finalRecord.playerRatingDelta = fideCalc.roundedDelta;
        finalRecord.kFactorUsed = fideCalc.kFactor;

        updatedUser.rating = fideCalc.newRating;
        updatedUser.peakRating = Math.max(updatedUser.peakRating ?? 0, fideCalc.newRating);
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
          opponentRating: previousUserRating,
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
      if (userInTourney && updatedUser.rating !== null) {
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

  const anyModalOpen =
    showRankingModal || showProfileModal || showPlacementIntro || calibrationReveal !== null;

  return (
    <>
      {screen.view === 'menu' && (
        <MainMenu
          user={user}
          aiPlayers={aiPlayers}
          activeTournament={activeTournament}
          cloudStatus={cloudStatus}
          keyboardDisabled={anyModalOpen}
          onStartPlacement={() => setShowPlacementIntro(true)}
          onSelectVsAI={() => user.isCalibrated && setScreen({ view: 'lobby', mode: 'vs_ai' })}
          onSelectLearningMode={() =>
            user.isCalibrated && setScreen({ view: 'lobby', mode: 'learning' })
          }
          onSelectGuidedMode={() =>
            user.isCalibrated && setScreen({ view: 'lobby', mode: 'guided' })
          }
          onSelectTournaments={() =>
            user.isCalibrated && setScreen({ view: 'tournament_hub' })
          }
          onSelectTwoPlayers={() =>
            user.isCalibrated && setScreen({ view: 'lobby', mode: 'two_players' })
          }
          onOpenRanking={() => user.isCalibrated && setShowRankingModal(true)}
          onOpenProfile={() => user.isCalibrated && setShowProfileModal(true)}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen.view === 'lobby' && user.isCalibrated && (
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
          placementHeaderLabel={screen.placementHeaderLabel}
          onMatchFinished={handleMatchFinished}
          onAbortToMenu={() => setScreen({ view: 'menu' })}
        />
      )}

      {screen.view === 'tournament_hub' && user.isCalibrated && (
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
            screen.record.mode === 'learning' && user.isCalibrated
              ? () => setScreen({ view: 'lobby', mode: 'learning' })
              : undefined
          }
        />
      )}

      {screen.view === 'menu' && showPlacementIntro && !user.isCalibrated && (
        <PlacementIntroModal
          completedGames={user.placementGames}
          nextOpponent={nextPlacementOpponent}
          nextColor={nextPlacementColor}
          onStartGame={launchNextPlacementGame}
          onClose={() => setShowPlacementIntro(false)}
        />
      )}

      {screen.view === 'menu' && calibrationReveal && (
        <PlacementResultModal
          calibration={calibrationReveal}
          games={user.placementGames}
          onContinue={() => setCalibrationReveal(null)}
        />
      )}

      {showRankingModal && user.isCalibrated && (
        <WorldRankingModal
          user={user}
          aiPlayers={aiPlayers}
          onClose={() => setShowRankingModal(false)}
        />
      )}

      {showProfileModal && user.isCalibrated && (
        <ProfileCareerModal
          user={user}
          matches={matches}
          cloudStatus={cloudStatus}
          onClose={() => setShowProfileModal(false)}
          onUpdateNameAndFlag={(name, flag) => {
            const next = { ...user, name, countryFlag: flag };
            handleSaveUser(next);
          }}
          onResetCareer={(name, flag) => {
            const fresh = db.resetAllData(name, flag);
            setUser(fresh);
            setAiPlayers(db.getAIPlayers());
            setMatches([]);
            setActiveTournament(null);
            setShowProfileModal(false);
            setCalibrationReveal(null);
            setShowPlacementIntro(true);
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
