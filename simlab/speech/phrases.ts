// How people talk about their day. PRIVATE to the generator: the app's parser must never import or copy this (spec 14e).
import type { Activity, Subject } from '../../src/core/model/kinds.ts';

export type Lang = 'en' | 'fr';
type Bank = Partial<Record<Activity, string[]>>;
/** What was done for the business, added after the sentence. */
export const BUSINESS_DETAILS: Record<Lang, Record<string, string[]>> = {
  en: { 'cold messages': ['sent cold messages', 'did some cold emails'], flyers: ['gave out flyers', 'put up a few posters'], 'social post': ['made an insta post for it', 'posted about it on insta'], 'asking friends': ['asked friends if they knew someone', 'asked around'], 'marketplace ad': ['wrote an ad on leboncoin', 'put a listing online'], selling: ['did the orders', 'delivered stuff'], setup: ['set things up', 'did the website'] },
  fr: { 'cold messages': ['envoyé des messages de prospection', 'prospecté par message'], flyers: ['distribué des flyers', 'collé des affiches'], 'social post': ["fait un post insta pour ça", 'posté dessus sur insta'], 'asking friends': ["demandé à des potes s'ils connaissaient quelqu'un", 'demandé autour de moi'], 'marketplace ad': ['mis une annonce sur leboncoin', 'publié une annonce'], selling: ['fait les commandes', 'livré'], setup: ['préparé le site', 'mis en place le truc'] },
};
/** Where it hurts, in everyday words: the place read by the app, then how people say it. */
export const PAINS: Record<string, [place: string, en: string, fr: string]> = {
  shoulders: ['shoulder', 'shoulder', "à l'épaule"], back: ['back', 'back', 'au dos'], 'lower back': ['back', 'back', 'au dos'], thighs: ['knee', 'knee', 'au genou'], hamstrings: ['thigh', 'thigh', 'à la cuisse'], glutes: ['hip', 'hip', 'à la hanche'],
  calves: ['ankle', 'ankle', 'à la cheville'], forearms: ['wrist', 'wrist', 'au poignet'], biceps: ['elbow', 'elbow', 'au coude'], triceps: ['elbow', 'elbow', 'au coude'],
};
/** {x} = the thing, with its article in French. {b} = the bare name. {t} = time words, removed when nothing is said about time. */
export const PHRASES: Record<Lang, Bank> = {
  en: {
    study: ['did some {b} {t}', 'worked on {b} {t}', 'revised {b} {t}', '{b} homework {t}', 'grinded {b} {t}', 'studied {b} {t}', '{b} {t}', 'tried to understand {b} {t}', 'sat down with my {b} stuff {t}'],
    anki: ['did my anki {t}', 'flashcards {t}', 'reviewed my {b} cards {t}', 'anki for {b} {t}'],
    class: ['had class {t}', 'school {t}', 'lectures {t}', 'was at school {t}'],
    exam: ['had my {b} test {t}', 'the {b} exam was {t}', 'sat the {b} exam {t}'],
    sport: ['went {b} {t}', '{b} {t}', 'did {b} {t}', '{b} session {t}', 'trained, {b} {t}'],
    business: ['worked on {b} {t}', 'spent time on my {b} thing {t}', '{b} business {t}', 'pushed {b} forward {t}'],
    social: ['hung out with friends {t}', 'saw some friends {t}', 'was out with the guys {t}', 'chilled with people {t}'],
    family: ['family lunch {t}', 'was with my family {t}', 'ate at my grandparents {t}'],
    hobby: ['{b} {t}', 'some {b} {t}', 'enjoyed a bit of {b} {t}'],
    chores: ['{b} {t}', 'had to do {b} {t}'],
    nap: ['took a nap {t}', 'napped {t}', 'crashed on the sofa {t}'],
    meal: ['ate {b} {t}', 'had {b} {t}'],
    rest: ['did nothing {t}', 'just rested {t}', 'lay on my bed {t}'],
    scrolling: ['was on my phone {t}', 'scrolled {t}', 'wasted time on tiktok {t}', 'doomscrolled {t}', 'got lost in reels {t}'],
    'video-games': ['played video games {t}', 'gamed {t}', 'played on the ps5 {t}', 'a few games of fifa {t}'],
    masturbation: ['masturbated {t}', 'fapped {t}', 'slipped, masturbation {t}'],
  },
  fr: {
    study: ["j'ai bossé {x} {t}", 'révisé {x} {t}', "j'ai travaillé {x} {t}", '{b} {t}', "j'ai fait mes exos de {b} {t}", 'un peu de {b} {t}', "je me suis mis sur {x} {t}", 'taffé {x} {t}'],
    anki: ["j'ai fait mes anki {t}", 'cartes de {b} {t}', 'flashcards {t}', 'anki {b} {t}'],
    class: ["j'avais cours {t}", 'cours {t}', "j'étais au lycée {t}", 'en cours {t}'],
    exam: ["j'ai eu mon contrôle de {b} {t}", 'ds de {b} {t}', "l'examen de {b} {t}"],
    sport: ['{b} {t}', "je suis allé faire {b} {t}", 'séance de {b} {t}', "j'ai fait {b} {t}"],
    business: ["j'ai avancé sur {b} {t}", 'bossé sur mon business {b} {t}', '{b} {t}, mon projet'],
    social: ['vu des potes {t}', "j'étais avec des amis {t}", 'sorti avec les copains {t}', 'traîné avec les gars {t}'],
    family: ['repas de famille {t}', 'chez mes grands-parents {t}', 'avec mes parents {t}'],
    hobby: ['{b} {t}', 'un peu de {b} {t}'],
    chores: ['{b} {t}', "j'ai dû faire {b} {t}"],
    nap: ['fait une sieste {t}', 'sieste {t}', "je me suis endormi {t}"],
    meal: ['mangé {t}', '{b} {t}'],
    rest: ["j'ai rien fait {t}", 'posé dans mon lit {t}', 'je me suis reposé {t}'],
    scrolling: ['sur mon tel {t}', "j'ai scrollé {t}", 'perdu du temps sur insta {t}', 'tiktok {t}', "j'ai traîné sur mon téléphone {t}"],
    'video-games': ["j'ai joué à la play {t}", 'jeux vidéo {t}', 'quelques games {t}', 'joué à fifa {t}'],
    masturbation: ['masturbation {t}', "je me suis branlé {t}", "j'ai craqué, masturbation {t}"],
  },
};
export const SUBJECT_NAMES: Record<Lang, Record<Subject, [article: string, bare: string][]>> = {
  en: { maths: [['maths', 'maths'], ['math', 'math']], physics: [['physics', 'physics']], chemistry: [['chemistry', 'chemistry'], ['chem', 'chem']], cs: [['cs', 'cs'], ['computer science', 'computer science'], ['coding', 'coding']] },
  fr: { maths: [['les maths', 'maths']], physics: [['la physique', 'physique']], chemistry: [['la chimie', 'chimie']], cs: [["l'info", 'info'], ["l'informatique", 'informatique']] },
};
export const SPORT_NAMES: Record<Lang, Record<string, string[]>> = {
  en: { gym: ['gym', 'lifting', 'the gym'], push: ['push day', 'chest and triceps'], pull: ['pull day', 'back and biceps'], legs: ['leg day', 'legs'], 'full body': ['full body'], running: ['running', 'a run'], swimming: ['swimming'], football: ['football', 'football practice'], climbing: ['climbing', 'bouldering'], tennis: ['tennis'], cycling: ['cycling', 'a bike ride'] },
  fr: { gym: ['la muscu', 'la salle'], push: ['push', 'pecs triceps'], pull: ['pull', 'dos biceps'], legs: ['les jambes', 'legs'], 'full body': ['full body'], running: ['la course', 'un footing', 'du running'], swimming: ['la natation', 'la piscine'], football: ['du foot', 'foot'], climbing: ["de l'escalade", 'escalade'], tennis: ['du tennis', 'tennis'], cycling: ['du vélo', 'vélo'] },
};
export const THINGS_FR: Record<string, string> = {
  guitar: 'guitare', drawing: 'dessin', reading: 'lecture', piano: 'piano', music: 'musique', podcasts: 'podcasts', cooking: 'cuisine', dancing: 'danse', photography: 'photo', visiting: 'visite de la ville',
  laundry: 'une lessive', shopping: 'les courses', cleaning: 'le ménage', lunch: 'déjeuner', dinner: 'dîner', doctor: 'médecin', administration: 'des papiers', 'a broken bike': 'réparer mon vélo', 'helping a neighbour': 'aider un voisin',
};
export const LINKS: Record<Lang, string[]> = { en: ['then', 'after that', 'and', 'later', 'and then', ''], fr: ['puis', 'après', 'et', 'ensuite', 'et après', ''] };
export const FILLERS: Record<Lang, string[]> = { en: ['like', 'honestly', 'anyway', 'you know', 'well'], fr: ['euh', 'bref', 'franchement', 'genre', 'du coup'] };
export const FIXES: Record<Lang, string[]> = { en: ['no wait', 'sorry i mean', 'actually no'], fr: ['non attends', 'enfin non', 'pardon je veux dire'] };
export const DRINKS: Record<Lang, [one: string, many: string][]> = { en: [['had a beer', 'had {n} beers'], ['one drink', '{n} drinks'], ['drank a glass of wine', 'drank {n} glasses']], fr: [['bu une bière', 'bu {n} bières'], ['pris un verre', 'pris {n} verres'], ['une pinte', '{n} pintes']] };
/** Bad-habit words that are NOT a slip of mine today. The app must understand every one of them as "nothing bad". */
export const TRAPS: Record<Lang, string[]> = {
  en: ["didn't drink tonight", 'no phone in bed for once', 'my brother played video games all day, not me', 'my friend was completely drunk', 'read an article about alcohol', 'almost scrolled but i stopped myself', 'they offered me a beer and i said no', 'zero tiktok today', 'tomorrow no video games', 'yesterday i drank too much but today nothing', 'watched a documentary about gaming addiction', 'bought a phone case'],
  fr: ["j'ai pas bu ce soir", 'pas de téléphone au lit pour une fois', 'mon frère a joué à la console toute la journée, pas moi', 'mon pote était complètement bourré', "lu un article sur l'alcool", "j'ai failli scroller mais je me suis arrêté", "on m'a proposé une bière j'ai dit non", 'zéro tiktok', 'demain pas de jeux vidéo', "hier j'avais trop bu mais là rien", "regardé un documentaire sur l'addiction aux jeux", 'acheté une coque de téléphone'],
};
export const NOTHING_SAID: Record<Lang, string[]> = { en: ['not much to say', 'it rained all day', 'the bus was late again', 'mum made pasta', 'my teacher was funny', 'i should call grandma'], fr: ['rien de spécial', 'il a plu toute la journée', 'le bus était encore en retard', 'maman a fait des pâtes', 'le prof était drôle', 'faut que je rappelle mamie'] };
export const MOODS: Record<Lang, string[][]> = {
  en: [['awful day', 'i feel terrible'], ['not great today', 'kind of sad'], ['normal day', 'it was ok'], ['good day', 'feeling good'], ['amazing day', 'best day in weeks']],
  fr: [['journée horrible', 'je me sens super mal'], ['pas ouf', 'un peu triste'], ['journée normale', 'ça va'], ['bonne journée', 'je me sens bien'], ['journée incroyable', 'au top']],
};
/** What dictation or a tired thumb does to a word. */
export const MISHEARD: Record<Lang, [string, string][]> = {
  en: [['maths', 'math'], ['their', 'there'], ['revised', 'revise'], ['studied', 'study'], ['physics', 'physic'], ['went', 'when'], ['some', 'sum']],
  fr: [["j'ai", 'jai'], ['bossé', 'bosser'], ['révisé', 'réviser'], ["c'est", 'ses'], ['et', 'est'], ['travaillé', 'travailler'], ['fait', 'fais'], ['cours', 'cour'], ['joué', 'jouer']],
};
export const COUNT_WORDS: Record<Lang, string[]> = { en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], fr: ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'] };
