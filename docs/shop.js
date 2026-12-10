"use strict";
const el=id=>document.getElementById(id);
const today=new Date();
const day=n=>{const d=new Date(today);d.setDate(d.getDate()+n);return d.toLocaleDateString("sv-SE")};
const tables=[
 ["Sales","बिक्री",["date","product","quantity","cost","price"],[[day(-1),"Rice",12,50,65],[day(-2),"Tea",4,90,110]]],
 ["Stock","स्टॉक",["product","stock","reorder_level","expiry","unit_cost"],[["Rice",6,20,"",50],["Tea",18,10,day(5),90]]],
 ["Udhaar","उधार",["customer","balance","due_date"],[["Demo customer",450,day(-2)]]],
 ["Closing","दिन का हिसाब",["date","cash_sales","cash_received","upi_sales","upi_received"],[[day(0),1000,950,500,500]]],
 ["Suppliers","सप्लायर",["supplier","product","price","delivery_days","minimum_units"],[["Supplier A","Rice",50,2,10],["Supplier B","Rice",48,5,25]]]
];
const data=tables.map(t=>t[3]), sources=tables.map(()=>"");
const hi=()=>el("lang").selectedIndex===1;
const tr=(a,b)=>hi()?b:a;
function node(tag,text,parent){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function download(name,rows){
 const sheet=XLSX.utils.aoa_to_sheet(rows);const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,sheet,"Sheet1");XLSX.writeFile(book,name+".xlsx");
}
function render(){
 document.documentElement.lang=hi()?"hi":"en";
 el("title").textContent=tr("Shop desk","दुकान का हिसाब");
 el("intro").textContent=tr("Start with the sample shop or import your spreadsheets. Files stay in this tab. Refresh to reset.","नमूना देखें या अपनी फ़ाइल चुनें। फ़ाइल इसी टैब में रहती है। रीसेट करने के लिए रीफ़्रेश करें।");
 el("actions").textContent=tr("Today's actions","आज के काम");
 const imports=el("imports");imports.replaceChildren();
 tables.forEach(([en,hindi,headers,sample],i)=>{
 const box=node("section","",imports);box.className="panel";node("h2",hi()?hindi:en,box);
 node("p",sources[i]||tr("Sample data","नमूना डेटा"),box);
 const template=node("button",tr("Download template","टेम्पलेट डाउनलोड"),box);template.className="secondary";template.onclick=()=>download(en,[headers,...sample]);
 const input=node("input","",box);input.type="file";input.accept=".csv,.xlsx";input.setAttribute("aria-label",en+" spreadsheet");
 const msg=node("p","",box);
 input.onchange=async()=>{try{
 const f=input.files[0];if(!f)return;
 const wb=XLSX.read(await f.arrayBuffer(),{type:"array",cellDates:true});
 const [head,...rows]=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:""});
 const indices=headers.map(h=>head?.indexOf(h)??-1);
 if(indices.includes(-1))throw Error(tr("Use the columns in the template.","टेम्पलेट के कॉलम इस्तेमाल करें।"));
 const parsed=rows.map((r,j)=>indices.map((k,c)=>{
 let v=r[k];const h=headers[c];
 if(["date","due_date","expiry"].includes(h)){
 if(h==="expiry"&&v==="")return "";
 if(v instanceof Date)v=v.toLocaleDateString("sv-SE");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||isNaN(Date.parse(v)))throw Error("Row "+(j+2)+": "+h+" (YYYY-MM-DD)");
 }else if(!["customer","supplier","product"].includes(h)){
 if(String(v).trim()===""||!Number.isFinite(Number(v))||Number(v)<0)throw Error("Row "+(j+2)+": "+h);
 v=Number(v);
 }else if(!String(v).trim())throw Error("Row "+(j+2)+": "+h);
 return v;
 }));
 data[i]=parsed;sources[i]=f.name;render();
 }catch(e){msg.textContent=e.message}};
 });
 const out=el("output");out.replaceChildren();
 const list=(title,lines)=>{node("h3",title,out);const ul=node("ul","",out);for(const line of lines.length?lines:[tr("None","कोई नहीं")])node("li",line,ul)};
 const reorder=data[1].filter(r=>r[1]<r[2]).map(r=>[r[0],r[2]-r[1]]);
 const dues=data[2].filter(r=>r[1]>0&&r[2]<=day(0));
 list(tr("Reorder to target","स्टॉक की कमी"),reorder.map(r=>r.join(" · ")));
 const order=node("button",tr("Download reorder list","ऑर्डर सूची डाउनलोड"),out);order.onclick=()=>download("Reorder",[["product","units_to_order"],...reorder]);
 list(tr("Collections due","बकाया वसूली"),dues.map(r=>r[0]+" · ₹"+r[1]+" · "+r[2]));
 if(dues.length){
 const details=node("details","",out);node("summary",tr("Review payment reminders","भुगतान संदेश देखें"),details);
 dues.forEach(([name,balance,date])=>node("p",hi()?`नमस्ते ${name}, आपके खाते में ₹${balance} बकाया है। भुगतान की तारीख ${date} थी। कृपया अपनी सुविधा से भुगतान की जानकारी दें। धन्यवाद।`:`Hello ${name}, your outstanding balance is ₹${balance}, due on ${date}. Please let us know when you can make the payment. Thank you.`,details));
 }
 const collect=node("button",tr("Download collection list","वसूली सूची डाउनलोड"),out);collect.onclick=()=>download("Collections",[tables[2][2],...dues]);
 list(tr("Expired or expiring within 14 days","समाप्त या 14 दिन के अंदर एक्सपायरी"),data[1].filter(r=>r[1]>0&&r[3]&&r[3]<=day(14)).map(r=>r[0]+" · "+r[3]));
 list(tr("Closing differences (received minus sales)","दिन का अंतर (प्राप्त राशि घटा बिक्री)"),data[3].filter(r=>r[2]!==r[1]||r[4]!==r[3]).map(r=>r[0]+" · Cash ₹"+(r[2]-r[1])+" · UPI ₹"+(r[4]-r[3])));
 list(tr("Supplier quotes","सप्लायर के भाव"),[...data[4]].sort((a,b)=>String(a[1]).localeCompare(String(b[1]))||a[2]-b[2]).map(r=>r[1]+" · "+r[0]+" · ₹"+r[2]+" · "+r[3]+tr(" days · minimum "," दिन · न्यूनतम ")+r[4]));
 const sum=(fn)=>data[0].reduce((s,r)=>s+fn(r),0);
 node("h3",tr("Sales summary","बिक्री का सारांश"),out);
 node("p",tr("Sales","बिक्री")+" ₹"+sum(r=>r[2]*r[4])+" · "+tr("Gross profit","सकल लाभ")+" ₹"+sum(r=>r[2]*(r[4]-r[3]))+" · "+tr("Stock value at cost","स्टॉक का लागत मूल्य")+" ₹"+data[1].reduce((s,r)=>s+r[1]*r[4],0)+" · "+tr("Outstanding","बकाया")+" ₹"+data[2].reduce((s,r)=>s+r[1],0),out);
}
el("lang").onchange=render;render();
