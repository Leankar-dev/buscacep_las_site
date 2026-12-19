interface AnalyticsTarget {
  measurementId: string;
  hostname: string;
}

export function analyticsScript({ measurementId, hostname }: AnalyticsTarget): string {
  return `(function(){if(location.hostname!=='${hostname}')return;window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${measurementId}');function load(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${measurementId}';document.head.appendChild(s)}function schedule(){if('requestIdleCallback'in window)window.requestIdleCallback(load,{timeout:3000});else setTimeout(load,1500)}if(document.readyState==='complete')schedule();else window.addEventListener('load',schedule,{once:true})})();`;
}
