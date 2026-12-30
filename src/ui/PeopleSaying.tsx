import { useTranslation } from 'react-i18next';
import { TALK, resident, type Voice } from '../engine/residents';
import { ResidentFace } from './ResidentFace';
import { say } from './sentence';

interface Props {
  voices: Voice[];
  onShow: (voice: Voice) => void;
  onRaise: () => void;
}

/** "People are saying": what residents think, newest first, and the way to change it. */
export function PeopleSaying({ voices, onShow, onRaise }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <div className="people-head">
        <h3 className="loan-heading">{t('voices.heading')}</h3>
        <button type="button" data-testid="raise-approval" onClick={onRaise}>
          {t('voices.raise')}
        </button>
      </div>
      {voices.length === 0 ? (
        <p className="panel-note" data-testid="voices-empty">
          {t('voices.empty')}
        </p>
      ) : (
        <ul className="voices" data-testid="voices">
          {voices.map((voice) => {
            const person = resident(voice.residentId);
            if (!person) return null;
            const shared = voice.people < TALK.sameFrom ? null : t('voices.same', { n: voice.people });
            return (
              <li key={voice.id} className={`voice ${voice.mood}`} data-testid="voice" data-topic={voice.topic} data-mood={voice.mood}>
                <ResidentFace look={person.face} />
                <div>
                  <p className="voice-who">
                    <strong>{person.name}</strong> <span>{t(`voices.mood.${voice.mood}`)}</span>{' '}
                    <small>{say(t, { key: voice.place.key, names: voice.place.near ? { place: voice.place.near } : undefined })}</small>
                  </p>
                  <p className="feed-text">{t(voice.textKey)}</p>
                  {shared ? <small data-testid="voice-same">{shared}</small> : null}
                </div>
                <button type="button" className="feed-show" data-testid="voice-show" onClick={() => onShow(voice)}>
                  {t('common.show')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
