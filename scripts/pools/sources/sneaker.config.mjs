// Sneaker brands: brands known for sneakers or sports shoes, picked by hand from Wikipedia's shoe,
// athletic-shoe, sportswear and skate-shoe brand categories. The facts of the best-known are in the overrides.

export default {
  id: 'sneaker',
  title: 'Sneaker brands',
  rules: 'A brand known for its sneakers (trainers) or sports shoes: athletic, skate, running, football and casual-sneaker brands, sub-brands such as Jordan and Yeezy included; fashion houses, shops and single models do not count. founded = the year the brand (or the company that became it) was founded, checked by hand for the best-known. originUS = founded in the United States (false: elsewhere; countries = where). startedWithShoes = its first products were footwear (false: clothing, equipment or anything else: New Balance began with arch supports). namedAfterPerson = named after a real person, founder or family, acronyms of a person’s name included (Adidas, Lotto, Ellesse); goddesses, animals and places are not people.',
  minLinks: 1,
  categories: false,
  where: `VALUES ?item { wd:Q319515 wd:Q3895 wd:Q157064 wd:Q2031485 wd:Q1135366 wd:Q26924 wd:Q327247 wd:Q670764 wd:Q735873 wd:Q2945643 wd:Q1156731 wd:Q1687798 wd:Q1422386 wd:Q1208130 wd:Q4970227 wd:Q604377 wd:Q74586 wd:Q742988 wd:Q2749140 wd:Q850307 wd:Q482539 wd:Q7385139 wd:Q2630615 wd:Q3480338 wd:Q7601504 wd:Q7228459 wd:Q3493536 wd:Q4828498 wd:Q2749168 wd:Q2976003 wd:Q5315463 wd:Q1650688 wd:Q3274119 wd:Q1343270 wd:Q1921997 wd:Q7845544 wd:Q466183 wd:Q1272525 wd:Q1321475 wd:Q483915 wd:Q4653060 wd:Q17085496 wd:Q3351674 wd:Q1230766 wd:Q7937938 wd:Q2076935 wd:Q16824942 wd:Q3821214 wd:Q16968110 wd:Q16908664 wd:Q3368657 wd:Q20086554 wd:Q20716083 wd:Q22662572 wd:Q85791295 wd:Q104670193 wd:Q55146336 wd:Q43452713 wd:Q10357221 wd:Q11283586 wd:Q30918904 wd:Q123501270 wd:Q10859570 wd:Q126113062 wd:Q688082 wd:Q1130577 wd:Q978919 wd:Q651470 wd:Q1112588 wd:Q1828588 wd:Q1280255 wd:Q408861 wd:Q7306788 wd:Q2096177 wd:Q17144185 wd:Q4356504 wd:Q1723726 wd:Q3555267 wd:Q926699 wd:Q4048384 wd:Q588001 wd:Q2654262 wd:Q1051799 wd:Q663571 wd:Q1361595 wd:Q7093962 wd:Q3196356 wd:Q3961093 wd:Q5315460 wd:Q1030922 wd:Q4021859 wd:Q7820400 wd:Q3073822 wd:Q10846067 wd:Q5424660 wd:Q1074372 wd:Q2022655 wd:Q3108205 wd:Q3040471 wd:Q16985582 wd:Q1617132 wd:Q17986615 wd:Q48968407 wd:Q20657228 wd:Q22101752 wd:Q25352034 wd:Q28224724 wd:Q28405569 wd:Q30591057 wd:Q55642642 wd:Q65118650 wd:Q65052283 wd:Q81518911 wd:Q106390777 wd:Q122187026 wd:Q18412080 wd:Q3063461 wd:Q773924 wd:Q152784 wd:Q847119 wd:Q579334 wd:Q420953 wd:Q797750 wd:Q652047 wd:Q309031 wd:Q1329777 wd:Q2021416 wd:Q265066 wd:Q2855977 wd:Q1353057 wd:Q2567426 wd:Q2120822 wd:Q1282473 wd:Q2948688 wd:Q2555271 wd:Q509349 wd:Q7576421 wd:Q1066156 wd:Q567630 wd:Q532310 wd:Q631894 wd:Q7936175 wd:Q735004 wd:Q2012903 wd:Q4683720 wd:Q3027516 wd:Q2759606 wd:Q7157843 wd:Q2077529 wd:Q1439645 wd:Q1140843 wd:Q2263500 wd:Q6695032 wd:Q7970760 wd:Q7250716 wd:Q12182765 wd:Q11320384 wd:Q23702067 wd:Q30541887 wd:Q16525801 wd:Q98142473 wd:Q137176618 wd:Q67933656 wd:Q132717536 wd:Q1329463 wd:Q3216440 wd:Q1966442 wd:Q1327775 wd:Q2368250 wd:Q96405041 wd:Q357370 wd:Q409335 wd:Q1539185 wd:Q6328370 wd:Q85801235 wd:Q3746269 wd:Q7021712 wd:Q7355106 wd:Q134693310 wd:Q4981946 wd:Q3943471 }`,
  facts: [
    { tag: 'countries', prop: 'P17', kind: 'country', continents: false },
    { tag: 'founded', prop: 'P571', kind: 'year' },
  ],
  derive(t) {
    if (t.countries?.length) t.originUS = t.countries[0] === 'us'
    return t
  },
}
