import {describe,it,expect} from 'vitest';
import {agendaAlertRecipients} from './agenda-notification.server';
describe('alertes agenda',()=>{
  it('Lucie reçoit les alertes de ses rdv en plus de Sophie',()=>expect(agendaAlertRecipients('Lucie')).toEqual(['sophielincz76@gmail.com','soinslucie@gmail.com']));
  it('Peggy reçoit les alertes de ses rdv en plus de Sophie',()=>expect(agendaAlertRecipients('peggy')).toEqual(['sophielincz76@gmail.com','peggy.teteauxpieds@gmail.com']));
  it('rdv de Sophie : une seule alerte',()=>expect(agendaAlertRecipients('Sophie')).toEqual(['sophielincz76@gmail.com']));
});
