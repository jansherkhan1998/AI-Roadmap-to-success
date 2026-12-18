import {initializeApp,cert,getApps} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
const projectId=process.env.FIREBASE_ADMIN_PROJECT_ID;const clientEmail=process.env.FIREBASE_ADMIN_CLIENT_EMAIL;const privateKey=process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g,'\n');
if(!projectId||!clientEmail||!privateKey)throw new Error('Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY before seeding.');
if(!getApps().length)initializeApp({credential:cert({projectId,clientEmail,privateKey})});
const db=getFirestore();
const subjects=[
{id:'electrical-electronics',name:'Electrical / Electronics Engineering',weight:70,topics:['Power distribution (11kV/132kV feeders, line losses, power factor)','Transformers','Induction and synchronous motors','Switchgear and protection','Circuit analysis','Basic electronics']},
{id:'information-technology',name:'Information Technology',weight:10,topics:['MS Excel formulas and shortcuts','MS Word','Networking basics','Operating systems and hardware']},
{id:'pakistan-studies',name:'Pakistan Studies',weight:5,topics:['Post-1947 history','KP and merged districts geography','Major hydro and power projects']},
{id:'general-knowledge',name:'General Knowledge',weight:5,topics:['NEPRA, NTDC, WAPDA, PEPCO and DISCOs','Capitals and currencies','World organizations']},
{id:'islamic-studies',name:'Islamic Studies',weight:5,topics:['Seerah','Ghazwat','Pillars of Islam','Quranic basics']},
{id:'current-affairs',name:'Current Affairs',weight:5,topics:['Pakistan energy sector updates 2025–2026','Major global and national events']}];
const batch=db.batch();
batch.set(db.collection('exams').doc('tesco-etea'),{id:'tesco-etea',name:'TESCO Paid Internship (ETEA)',provider:'ETEA',description:'Electrical/Electronics engineering internship test preparation.',active:true,subjects:subjects.map(({id,name,weight})=>({id,name,weight})),defaultPattern:{questionCount:100,durationMinutes:120,negativeMarking:0,weights:{'electrical-electronics':70,'information-technology':10,'pakistan-studies':5,'general-knowledge':5,'islamic-studies':5,'current-affairs':5}},updatedAt:new Date()},{merge:true});
for(const s of subjects){batch.set(db.collection('subjects').doc('tesco-etea_'+s.id),{...s,examId:'tesco-etea'},{merge:true})}
const genericExams=[
{id:'mdcat',name:'MDCAT',provider:'PMDC',subjects:[{id:'biology',name:'Biology'},{id:'chemistry',name:'Chemistry'},{id:'physics',name:'Physics'},{id:'english',name:'English'},{id:'logical-reasoning',name:'Logical Reasoning'}]},
{id:'ecat',name:'ECAT',provider:'Authority-specific',subjects:[{id:'mathematics',name:'Mathematics'},{id:'physics',name:'Physics'},{id:'chemistry',name:'Chemistry'},{id:'computer-science',name:'Computer Science'},{id:'english',name:'English'}]},
{id:'nums',name:'NUMS',provider:'NUMS',subjects:[{id:'biology',name:'Biology'},{id:'chemistry',name:'Chemistry'},{id:'physics',name:'Physics'},{id:'english',name:'English'},{id:'logical-reasoning',name:'Logical Reasoning'}]},
{id:'nust-net',name:'NUST NET',provider:'NUST',subjects:[{id:'mathematics',name:'Mathematics'},{id:'physics',name:'Physics'},{id:'chemistry',name:'Chemistry'},{id:'computer-science',name:'Computer Science'},{id:'english',name:'English'}]},
{id:'fast',name:'FAST Entry Test',provider:'FAST',subjects:[{id:'mathematics',name:'Mathematics'},{id:'analytical',name:'Analytical Reasoning'},{id:'english',name:'English'},{id:'iq',name:'IQ'}]},
{id:'nts-nat',name:'NTS NAT',provider:'NTS',subjects:[{id:'verbal',name:'Verbal'},{id:'analytical',name:'Analytical'},{id:'quantitative',name:'Quantitative'},{id:'subject',name:'Subject Knowledge'}]},
{id:'custom',name:'Custom Entrance Test',provider:'User-defined',subjects:[]}];
for(const e of genericExams){batch.set(db.collection('exams').doc(e.id),{...e,defaultPattern:null,active:true,requiresPatternConfiguration:true},{merge:true});for(const s of e.subjects){batch.set(db.collection('subjects').doc(e.id+'_'+s.id),{...s,examId:e.id},{merge:true})}}
await batch.commit();console.log('Seeded TESCO ETEA blueprint and starter exam catalog. Add verified study materials and question records separately.');
