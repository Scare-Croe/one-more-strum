const B={surveyDone:true,tourDone:true,seenBasics:true,micDefault:'off',level:0,recLevel:0,course:{welcome:'2026-12-20'},basics:{strings:true,frets:true,tune:true,notes:true,quiz:true}};
module.exports=(o)=>Object.assign(JSON.parse(JSON.stringify(B)),o||{});
