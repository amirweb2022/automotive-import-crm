"use client";
import { useState } from "react";
export function SmsTemplateActivation({id}:{id:string}) { const [error,setError]=useState(""); async function activate(){setError("");const response=await fetch(`/api/sms/templates/${id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({action:"activate"})});if(!response.ok){setError("فعال‌سازی قالب انجام نشد.");return;}location.reload();} return <div><button type="button" className="secondary-button" onClick={()=>void activate()}>فعال‌سازی</button>{error&&<p role="alert">{error}</p>}</div>; }
