export type Fields = Record<string, string | number>;
export type Option = { id:number; label:string };
export type Defaults = { iva:number; spa:number; ivaSpa:number; specialSpa:number; specialSpaClientId:number };

export function changeClient(fields: Fields, client: string, defaults: Defaults): Fields {
  return {
    ...fields, pvcl_id_clie:client, camp_id:'', pdcl_id:'', contrato:'',
    imp_spa:Number(client) === defaults.specialSpaClientId ? defaults.specialSpa : defaults.spa,
  };
}

export function preview(fields: Fields) {
  const value = Number(fields.imp_valor || 0);
  const discount = value * Number(fields.imp_desc) / 100;
  const net = value - discount;
  const tax = net * Number(fields.imp_iva) / 100;
  const spa = net * Number(fields.imp_spa) / 100;
  const spaTax = spa * Number(fields.imp_ivaspa) / 100;
  return { value, discount, tax, spa, spaTax, total:net + tax + spa + spaTax };
}
