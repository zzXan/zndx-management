export const demoDashboard = {
  source: 'demo',
  metrics: [
    { id:'online', value:'2,486', delta:'+6%', color:'#278bff' },
    { id:'total', value:'48,732', delta:'+12%', color:'#20d7ad' },
    { id:'peak', value:'14:00 - 15:00', delta:'', color:'#8582ff' },
    { id:'entries', value:'32,917', delta:'+10%', color:'#ffad45' },
  ],
  trend: [
    {time:'00:00',total:600,entry:380,exit:220},{time:'04:00',total:480,entry:260,exit:220},
    {time:'08:00',total:1980,entry:1200,exit:780},{time:'12:00',total:3400,entry:1950,exit:1450},
    {time:'14:00',total:3892,entry:2031,exit:1861},{time:'16:00',total:3500,entry:1900,exit:1600},{time:'20:00',total:2100,entry:1200,exit:900},
  ],
  regions:[{name:'大堂',count:892,share:'35.9%',color:'#278bff'},{name:'办公区',count:724,share:'29.1%',color:'#20d7ad'},{name:'会议区',count:486,share:'19.5%',color:'#ffad45'},{name:'休息区',count:384,share:'15.5%',color:'#8582ff'}],
  distribution:[{label:'0-6时',value:1245},{label:'6-12时',value:3217},{label:'12-18时',value:3892},{label:'18-24时',value:1378}],
  alerts:[{time:'20:47',text:'大堂区域人数超过阈值（>800人）',severity:'warning'},{time:'20:30',text:'人流恢复正常',severity:'info'},{time:'18:12',text:'午间高峰已过',severity:'info'},{time:'16:20',text:'会议区人数较多',severity:'info'},{time:'14:05',text:'人流开始上升',severity:'info'}],
};
