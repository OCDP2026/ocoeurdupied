import { expect, it } from 'vitest';
import { doctorSuggestions } from './doctor-directory';
it('ne propose que les médecins avec leurs coordonnées publiées',()=>{
  expect(doctorSuggestions([{professionalId:'a',professionType:'PHYSICIAN',lastName:'Exemple',firstName:'Anne',addresses:[{street:{fr:'Rue du Test'},number:'2',postalCode:'1860',city:{fr:'Meise'},contact:[{type:'TEL',value:'020000000'}]}]},{professionalId:'b',professionType:'NURSE',lastName:'Autre',firstName:'Nom'}])).toEqual([{id:'a-0',name:'Exemple Anne',address:'Rue du Test 2 1860 Meise',phone:'020000000'}]);
});
it('n’invente pas les coordonnées absentes',()=>{
  expect(doctorSuggestions([{professionalId:'a',professionType:'PHYSICIAN',lastName:'Exemple',firstName:'Anne'}])[0]).toEqual({id:'a-0',name:'Exemple Anne',address:'',phone:''});
});