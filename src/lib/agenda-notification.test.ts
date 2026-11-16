import {describe,it,expect} from 'vitest';
import {agendaAlertRecipients} from './agenda-notification.server';
describe('alertes agenda',()=>{
  it('Lucie reçoit les alertes de ses rdv en plus de Sophie',()=>expect(agendaAlertRecipients('Lucie')).toEqual(['sophielincz.ocdp@gmail.com','info.ocdp@gmail.com','agenda.ocdp@gmail.com','soinslucie@gmail.com']));
  it('Peggy reçoit les alertes de ses rdv en plus de Sophie',()=>expect(agendaAlertRecipients('peggy')).toEqual(['sophielincz.ocdp@gmail.com','info.ocdp@gmail.com','agenda.ocdp@gmail.com','peggy.teteauxpieds@gmail.com']));
  it('rdv de Sophie : une seule alerte',()=>expect(agendaAlertRecipients('Sophie')).toEqual(['sophielincz.ocdp@gmail.com','info.ocdp@gmail.com','agenda.ocdp@gmail.com']));
});
